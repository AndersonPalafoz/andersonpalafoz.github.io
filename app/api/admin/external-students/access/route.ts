import { isAdminRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { externalClasses, externalStudents, users } from "@/drizzle/schema";
import { eq, inArray } from "drizzle-orm";
import { hashPassword } from "@/lib/password";
import { sendEmailNotification } from "@/lib/email";
import { canManageExternalClass, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { bumpSessionVersion } from "@/lib/session-version";
import { canProvisionExternalAccess } from "@/lib/student-link-validation";

function temporaryPassword() {
  return `AP-${crypto.randomUUID().replace(/-/g, "")}!9a`;
}

export async function POST(request: NextRequest) {
  const session = await requireTeacherOrAdmin();
  const isAdmin = isAdminRole(session?.user?.role);
  if (!session) return NextResponse.json({ error: `Acesso restrito a ${isAdmin ? "administradores" : "professores e administradores"}.` }, { status: 403 });
  const body = await request.json().catch(() => ({}));
  const classId = Number(body.classId);
  const resend = body.action === "resend";
  // studentIds presente mas inválido NÃO pode virar "turma inteira".
  if (body.studentIds !== undefined && !Array.isArray(body.studentIds)) {
    return NextResponse.json({ error: "Lista de alunos inválida." }, { status: 400 });
  }
  const rawStudentIds: unknown[] = Array.isArray(body.studentIds) ? body.studentIds : [];
  if (rawStudentIds.some((id) => typeof id !== "number" || !Number.isInteger(id) || id <= 0)) {
    return NextResponse.json({ error: "IDs de aluno inválidos." }, { status: 400 });
  }
  const requestedIds = [...new Set(rawStudentIds as number[])];
  if (requestedIds.length > 200) {
    return NextResponse.json({ error: "Selecione no máximo 200 alunos por solicitação." }, { status: 400 });
  }
  if (!Number.isInteger(classId) || classId <= 0) return NextResponse.json({ error: "Turma inválida." }, { status: 400 });

  const externalClass = await db.query.externalClasses.findFirst({ where: eq(externalClasses.id, classId) });
  if (!externalClass || externalClass.deletedAt) return NextResponse.json({ error: "Turma não encontrada." }, { status: 404 });
  if (!(await canManageExternalClass(session, classId))) {
    return NextResponse.json({ error: "Professores só podem gerenciar o acesso de alunos em suas próprias turmas." }, { status: 403 });
  }
  if (!(await allowLimitedRequest("external-access", String(session.user.id ?? session.user.email), 20))) {
    return NextResponse.json({ error: "Muitas solicitações de acesso. Tente mais tarde." }, { status: 429 });
  }
  const students = await db.query.externalStudents.findMany({ where: requestedIds.length ? inArray(externalStudents.id, requestedIds) : eq(externalStudents.externalClassId, classId) });
  const classStudents = students.filter((student) => student.externalClassId === classId && student.email);
  let created = 0;
  let linked = 0;
  let emailed = 0;
  let skippedDeletedAccount = 0;
  let skippedNotApproved = 0;
  let skippedRole = 0;
  let skippedStatus = 0;

  for (const student of classStudents) {
    // Allowlist de status: aluno externo inativo/cancelado não recebe
    // acesso provisionado nem vínculo novo.
    if (!canProvisionExternalAccess(student.status)) { skippedStatus += 1; continue; }
    const email = student.email!.trim().toLowerCase();
    let account = await db.query.users.findFirst({ where: eq(users.email, email) });
    // Conta excluída nunca é reativada por esta rota, e conta existente que
    // não está aprovada não é aprovada "de carona": aprovação é decisão do
    // fluxo de liberação. Só conta nova (criada aqui para aluno da turma) e
    // conta já provisionada por esta rota (loginMethod external-password)
    // recebem senha temporária.
    if (account?.deletedAt) { skippedDeletedAccount += 1; continue; }
    if (account && account.approvalStatus !== "approved" && account.loginMethod !== "external-password") {
      skippedNotApproved += 1;
      continue;
    }
    // Conta de professor/admin com o mesmo e-mail nunca é vinculada como
    // aluno externo nem recebe senha temporária por esta rota.
    if (account && account.role !== "user") { skippedRole += 1; continue; }
    let temporary: string | null = null;
    if (!account) {
      temporary = temporaryPassword();
      const [createdUser] = await db.insert(users).values({ openId: `external-${crypto.randomUUID()}`, name: student.socialName || student.name, email, passwordHash: hashPassword(temporary), mustChangePassword: true, loginMethod: "external-password", role: "user", approvalStatus: "approved" }).returning();
      account = createdUser;
      created += 1;
    } else if (resend && account.loginMethod === "external-password" && account.role === "user" && student.userId === account.id) {
      temporary = temporaryPassword();
      await db.update(users).set({ passwordHash: hashPassword(temporary), mustChangePassword: true, updatedAt: new Date() }).where(eq(users.id, account.id));
      await bumpSessionVersion(account.id);
    } else if (!account.passwordHash && account.loginMethod === "external-password" && account.role === "user" && student.userId === account.id) {
      temporary = temporaryPassword();
      await db.update(users).set({ passwordHash: hashPassword(temporary), mustChangePassword: true, loginMethod: "external-password", updatedAt: new Date() }).where(eq(users.id, account.id));
    }
    if (account.id !== student.userId) {
      await db.update(externalStudents).set({ userId: account.id, updatedAt: new Date() }).where(eq(externalStudents.id, student.id));
      linked += 1;
    }
    if (temporary) {
      const loginUrl = `${process.env.NEXTAUTH_URL || "https://andersonpalafoz.vercel.app"}/login`;
      const safeName = (student.socialName || student.name).replace(/[<>]/g, "");
      await sendEmailNotification({ to: email, subject: "Seu acesso à Área do Aluno", htmlContent: `<div style="font-family:Arial,sans-serif;line-height:1.6"><h2>Olá, ${safeName}!</h2><p>Seu acesso à turma <strong>${externalClass.courseName}</strong> foi criado.</p><p><strong>E-mail:</strong> ${email}<br/><strong>Senha temporária:</strong> ${temporary}</p><p><a href="${loginUrl}">Entrar na plataforma</a></p><p>No primeiro acesso, você deverá cadastrar uma nova senha forte. A senha temporária não continuará válida após essa troca.</p></div>`, textContent: `Olá, ${safeName}! Acesse ${loginUrl} com o e-mail ${email} e a senha temporária ${temporary}. No primeiro acesso, troque-a por uma senha forte.` });
      emailed += 1;
    }
  }
  return NextResponse.json({ ok: true, total: classStudents.length, created, linked, emailed, skippedWithoutEmail: students.length - classStudents.length, skippedDeletedAccount, skippedNotApproved, skippedRole, skippedStatus });
}
