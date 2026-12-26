import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  courseOfferAttendance,
  courseOfferStudents,
  externalClassAttendance,
  externalClassGrades,
  externalStudents,
  users,
} from "@/drizzle/schema";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { resolveAndAuthorizeAcademicContext } from "@/lib/academic-context";
import {
  isLinkableStudentAccount,
  linkIdentityMatches,
} from "@/lib/student-link-validation";
import {
  normalizeIdentityText,
  validateImportRows,
  type ImportKind,
  type ValidatedImportRow,
} from "@/lib/student-record";

export const dynamic = "force-dynamic";

interface ContextStudent {
  courseOfferStudentId: number | null;
  externalStudentId: number | null;
  userId: number | null;
  name: string;
  email: string | null;
  studentIdNumber: string | null;
}

function matchStudent(row: ValidatedImportRow, students: ContextStudent[]): ContextStudent | null {
  if (row.email) {
    const byEmail = students.find((student) => student.email?.toLowerCase() === row.email);
    if (byEmail) return byEmail;
  }
  if (row.studentIdNumber) {
    const byId = students.find((student) => student.studentIdNumber === row.studentIdNumber);
    if (byId) return byId;
  }
  if (row.name) {
    const matches = students.filter((student) => normalizeIdentityText(student.name) === normalizeIdentityText(row.name));
    if (matches.length === 1) return matches[0];
  }
  return null;
}

/**
 * Importação CSV/XLSX com preview antes de gravar.
 * Sem `confirm`, só valida e mostra correspondências/erros — nada grava.
 * Com `confirm`, revalida no servidor e grava apenas linhas válidas,
 * contando importados/atualizados/ignorados. Tipos: alunos, presença, notas.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session?.user?.id) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const kind = String(body.kind ?? "") as ImportKind;
    if (!["alunos", "presenca", "notas"].includes(kind)) {
      return NextResponse.json({ error: "Tipo de importação inválido: alunos, presenca ou notas." }, { status: 400 });
    }
    const rows = Array.isArray(body.rows) ? (body.rows as Array<Record<string, unknown>>) : null;
    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: "Nenhuma linha para importar. Confira o arquivo e o cabeçalho." }, { status: 400 });
    }
    const access = await resolveAndAuthorizeAcademicContext(
      session,
      { offerId: body.offerId as string | number | null, classId: body.classId as string | number | null },
      "manage",
    );
    if (!access.allowed) {
      return NextResponse.json({ error: "Selecione uma turma/oferta do seu alcance para importar." }, { status: 403 });
    }
    const { offerId, classId } = access.context;

    const { valid, errors } = validateImportRows(kind, rows);

    const contextStudents: ContextStudent[] = offerId
      ? (await db.query.courseOfferStudents.findMany({ where: eq(courseOfferStudents.offerId, offerId) })).map((student) => ({
          courseOfferStudentId: student.id,
          externalStudentId: student.externalStudentId,
          userId: student.userId,
          name: student.name,
          email: student.email,
          studentIdNumber: student.studentIdNumber,
        }))
      : classId
        ? (await db.query.externalStudents.findMany({ where: eq(externalStudents.externalClassId, classId) })).map((student) => ({
            courseOfferStudentId: null,
            externalStudentId: student.id,
            userId: student.userId,
            name: student.name,
            email: student.email,
            studentIdNumber: student.studentIdNumber,
          }))
        : [];

    const preview = valid.map((row) => {
      const matched = matchStudent(row, contextStudents);
      return {
        row: row.row,
        name: row.name,
        email: row.email,
        studentIdNumber: row.studentIdNumber,
        date: row.date,
        attendanceStatus: row.attendanceStatus,
        assessmentTitle: row.assessmentTitle,
        score: row.score,
        matched: Boolean(matched),
        matchedName: matched?.name ?? null,
        warning:
          kind !== "alunos" && !matched
            ? "Aluno não encontrado nesta turma: a linha será ignorada na gravação."
            : kind === "notas" && matched && !matched.externalStudentId
              ? "Sem vínculo com turma externa: nota formal não pode ser gravada para esta linha."
              : kind === "alunos" && matched
                ? "Já existe nesta turma: será atualizado/ignorado, sem duplicar a ficha."
                : null,
      };
    });

    if (body.confirm !== true) {
      return NextResponse.json(
        {
          preview: true,
          kind,
          validCount: valid.length,
          errorCount: errors.length,
          errors,
          rows: preview,
          detail: "Preview: nada foi gravado ainda. Confira e confirme para importar.",
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    // Gravação confirmada é transacional: ou entra a planilha inteira
    // (alunos, presença e notas), ou nada — sem importação pela metade.
    const { imported, updated, skipped } = await db.transaction(async (tx) => {
      let imported = 0;
      let updated = 0;
      let skipped = errors.length;
      const attendanceByDate = new Map<string, Record<string, string>>();

      for (const row of valid) {
        const matched = matchStudent(row, contextStudents);

        if (kind === "alunos") {
          if (matched) {
            updated++;
            continue;
          }
          if (!row.name) {
            skipped++;
            continue;
          }
          const accountByEmail = row.email
            ? await tx.query.users.findFirst({ where: eq(users.email, row.email) })
            : undefined;
          // Só vincula conta de aluno aprovada/ativa e com nome
          // correspondente: e-mail da planilha não anexa a ficha a uma
          // conta de professor/admin, pendente, excluída ou de outra
          // pessoa. Sem vínculo válido, a ficha importa sem conta.
          const linkedUser =
            accountByEmail &&
            isLinkableStudentAccount(accountByEmail) &&
            linkIdentityMatches({
              providedName: row.name,
              providedEmail: row.email,
              targetNames: [accountByEmail.name, accountByEmail.socialName],
              targetEmail: accountByEmail.email,
            })
              ? accountByEmail
              : undefined;
          if (offerId) {
            const [inserted] = await tx
              .insert(courseOfferStudents)
              .values({
                offerId,
                userId: linkedUser?.id ?? null,
                name: row.name,
                email: row.email,
                studentIdNumber: row.studentIdNumber,
                status: "active",
              })
              .returning();
            contextStudents.push({
              courseOfferStudentId: inserted.id,
              externalStudentId: null,
              userId: inserted.userId,
              name: inserted.name,
              email: inserted.email,
              studentIdNumber: inserted.studentIdNumber,
            });
          } else if (classId) {
            const [inserted] = await tx
              .insert(externalStudents)
              .values({
                externalClassId: classId,
                userId: linkedUser?.id ?? null,
                name: row.name,
                email: row.email,
                phone: row.phone,
                studentIdNumber: row.studentIdNumber,
                status: "active",
              })
              .returning();
            contextStudents.push({
              courseOfferStudentId: null,
              externalStudentId: inserted.id,
              userId: inserted.userId,
              name: inserted.name,
              email: inserted.email,
              studentIdNumber: inserted.studentIdNumber,
            });
          }
          imported++;
          continue;
        }

        if (!matched) {
          skipped++;
          continue;
        }

        if (kind === "presenca" && row.date && row.attendanceStatus) {
          const studentKey = offerId ? matched.courseOfferStudentId : matched.externalStudentId;
          if (!studentKey) {
            skipped++;
            continue;
          }
          const map = attendanceByDate.get(row.date) ?? {};
          map[String(studentKey)] = row.attendanceStatus;
          attendanceByDate.set(row.date, map);
          imported++;
          continue;
        }

        if (kind === "notas") {
          const externalClassId = classId ?? access.context.classId;
          if (!externalClassId || !matched.externalStudentId || !row.assessmentTitle || !row.score) {
            skipped++;
            continue;
          }
          await tx.insert(externalClassGrades).values({
            externalClassId,
            studentId: matched.externalStudentId,
            offerId,
            courseOfferStudentId: matched.courseOfferStudentId,
            assessmentTitle: row.assessmentTitle,
            assessmentType: "custom",
            score: row.score,
            maxScore: row.maxScore ?? "10",
            assessmentDate: row.date,
            feedback: row.feedback,
          });
          imported++;
        }
      }

      for (const [date, map] of attendanceByDate.entries()) {
        if (offerId) {
          const existing = await tx.query.courseOfferAttendance.findFirst({
            where: and(eq(courseOfferAttendance.offerId, offerId), eq(courseOfferAttendance.date, date)),
          });
          let current: Record<string, string> = {};
          try {
            current = existing ? (JSON.parse(existing.attendanceData) as Record<string, string>) : {};
          } catch {
            current = {};
          }
          const merged = { ...current, ...map };
          if (existing) {
            await tx.update(courseOfferAttendance).set({ attendanceData: JSON.stringify(merged), updatedAt: new Date() }).where(eq(courseOfferAttendance.id, existing.id));
          } else {
            await tx.insert(courseOfferAttendance).values({ offerId, date, attendanceData: JSON.stringify(merged) });
          }
        } else if (classId) {
          const existing = await tx.query.externalClassAttendance.findFirst({
            where: and(eq(externalClassAttendance.externalClassId, classId), eq(externalClassAttendance.date, date)),
          });
          let current: Record<string, string> = {};
          try {
            current = existing ? (JSON.parse(existing.attendanceData) as Record<string, string>) : {};
          } catch {
            current = {};
          }
          const merged = { ...current, ...map };
          if (existing) {
            await tx.update(externalClassAttendance).set({ attendanceData: JSON.stringify(merged) }).where(eq(externalClassAttendance.id, existing.id));
          } else {
            await tx.insert(externalClassAttendance).values({ externalClassId: classId, date, attendanceData: JSON.stringify(merged) });
          }
        }
      }
      return { imported, updated, skipped };
    });

    return NextResponse.json(
      {
        success: true,
        kind,
        imported,
        updated,
        skipped,
        errors,
        detail: "Importação gravada com revalidação no servidor. Linhas inválidas ou sem correspondência foram ignoradas e contadas.",
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Erro na importação de alunos:", error);
    return NextResponse.json({ error: "Não foi possível importar. Nada foi gravado: a importação confirmada é transacional." }, { status: 500 });
  }
}
