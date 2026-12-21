import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { loadStudentRecords, type StudentRecord } from "@/lib/student-record-server";
import { applyStudentRecordFilters, toCsv } from "@/lib/student-record";
import { COURSE_CONTEXTS } from "@/lib/course-contexts";

export const dynamic = "force-dynamic";

type Dataset = "alunos" | "presenca" | "notas" | "turmas";

function exportRows(records: StudentRecord[], dataset: Dataset): { headers: string[]; rows: Array<Array<string | number | null>> } {
  if (dataset === "presenca") {
    return {
      headers: ["aluno", "email", "turma", "tipo_curso", "data", "presenca"],
      rows: records.flatMap((record) =>
        record.enrollments.flatMap((enrollment) =>
          enrollment.attendance.entries.map((entry) => [
            record.socialName || record.name,
            record.email,
            enrollment.title,
            enrollment.context.label,
            entry.date,
            entry.status,
          ]),
        ),
      ),
    };
  }
  if (dataset === "notas") {
    return {
      headers: ["aluno", "email", "turma", "avaliacao", "nota", "nota_maxima", "data", "feedback"],
      rows: records.flatMap((record) =>
        record.enrollments.flatMap((enrollment) =>
          enrollment.grades.map((grade) => [
            record.socialName || record.name,
            record.email,
            enrollment.title,
            grade.assessmentTitle,
            grade.score,
            grade.maxScore,
            grade.assessmentDate,
            grade.feedback,
          ]),
        ),
      ),
    };
  }
  if (dataset === "turmas") {
    const byTurma = new Map<string, Array<string | number | null>>();
    for (const record of records) {
      for (const enrollment of record.enrollments) {
        const key = enrollment.offerId ? `offer-${enrollment.offerId}` : enrollment.classId ? `class-${enrollment.classId}` : `course-${enrollment.courseId}`;
        const existing = byTurma.get(key);
        if (existing) existing[5] = Number(existing[5] ?? 0) + 1;
        else {
          byTurma.set(key, [
            enrollment.title,
            enrollment.institution,
            enrollment.context.label,
            enrollment.academicTerm,
            [enrollment.classDays, enrollment.classTime].filter(Boolean).join(" "),
            1,
          ]);
        }
      }
    }
    return {
      headers: ["turma", "instituicao", "tipo_curso", "periodo", "horario", "alunos"],
      rows: [...byTurma.values()],
    };
  }
  return {
    headers: [
      "aluno", "nome_social", "email", "telefone", "matricula", "status",
      "turma", "tipo_curso", "presenca_percentual", "media_notas",
      "pagamento", "certificado_pendente", "ultima_atividade",
    ],
    rows: records.flatMap((record) => {
      if (!record.enrollments.length) {
        return [[
          record.name, record.socialName, record.email, record.phone, record.studentIdNumber,
          record.status, null, null, null, null, null,
          record.certificatePending ? "sim" : "não", record.lastActivityAt,
        ]];
      }
      return record.enrollments.map((enrollment) => [
        record.name,
        record.socialName,
        record.email,
        record.phone,
        record.studentIdNumber,
        enrollment.status,
        enrollment.title,
        enrollment.context.label,
        enrollment.attendance.percent,
        enrollment.gradesAverage,
        enrollment.payment.statusLabel,
        enrollment.certificatePending ? "sim" : "não",
        record.lastActivityAt,
      ]);
    }),
  };
}

/**
 * Diretório da ficha única: lista deduplicada com filtros e exportação
 * CSV/XLSX (alunos, presença, notas, turmas). Escopo por vínculo do
 * professor; admin vê tudo.
 */
export async function GET(request: NextRequest) {
  try {
    const loaded = await loadStudentRecords();
    if (!loaded) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });

    const params = request.nextUrl.searchParams;
    const filtered = applyStudentRecordFilters(loaded.records, {
      query: params.get("q") ?? undefined,
      turmaKey: params.get("turma") ?? undefined,
      contextId: params.get("tipo") ?? undefined,
      status: params.get("status") ?? undefined,
      paymentOverdue: params.get("pagamentoAtrasado") === "1",
      certificatePending: params.get("certificadoPendente") === "1",
      inactive: params.get("inativo") ?? undefined,
    });

    const format = params.get("format");
    if (format === "csv" || format === "xlsx") {
      const dataset = (["alunos", "presenca", "notas", "turmas"].includes(params.get("dataset") ?? "")
        ? params.get("dataset")
        : "alunos") as Dataset;
      const { headers, rows } = exportRows(filtered, dataset);
      const filename = `alunos-${dataset}-${new Date().toISOString().slice(0, 10)}`;
      if (format === "csv") {
        return new NextResponse("﻿" + toCsv(headers, rows), {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${filename}.csv"`,
            "Cache-Control": "private, no-store",
          },
        });
      }
      const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, dataset);
      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return new NextResponse(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    return NextResponse.json(
      {
        students: filtered.map((record) => ({
          key: record.key,
          name: record.name,
          socialName: record.socialName,
          email: record.email,
          phone: record.phone,
          studentIdNumber: record.studentIdNumber,
          userId: record.userId,
          status: record.status,
          approvalStatus: record.approvalStatus,
          contextIds: record.contextIds,
          turmaKeys: record.turmaKeys,
          turmas: record.enrollments.map((enrollment) => ({
            title: enrollment.title,
            contextLabel: enrollment.context.label,
            status: enrollment.status,
          })),
          paymentOverdue: record.paymentOverdue,
          certificatePending: record.certificatePending,
          lastActivityAt: record.lastActivityAt,
        })),
        turmas: loaded.turmas,
        contexts: COURSE_CONTEXTS.map((context) => ({ id: context.id, label: context.label })),
        total: filtered.length,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Erro no diretório de alunos:", error);
    return NextResponse.json({ error: "Não foi possível carregar os alunos." }, { status: 500 });
  }
}
