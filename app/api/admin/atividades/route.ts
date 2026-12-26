import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { activities, courseSessions, users } from "@/drizzle/schema";
import { and, desc, eq, isNull } from "drizzle-orm";
import { canManageCourse, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { sanitizeAssessmentHtml } from "@/lib/sanitize-assessment-html";
import { isSessionPhase } from "@/lib/course-layers";

type TaskMetadata = { tag?: string; status?: "pending" | "completed"; subtasks?: Array<{ id: string; title: string; completed: boolean }>; attachments?: Array<{ id: string; name: string; url: string }>; order?: number };

function canManage(role?: string | null) { return role === "professor" || role === "admin" || role === "super_admin"; }
function serializeActivity(activity: any) {
  const metadata = (activity.metadata || {}) as TaskMetadata;
  return { ...activity, tag: metadata.tag ?? null, status: metadata.status ?? null, subtasks: metadata.subtasks ?? null, attachments: metadata.attachments ?? null, order: metadata.order ?? null };
}

async function getAccess(courseId?: number) {
  const session = await requireTeacherOrAdmin();
  if (!session || !canManage(session.user.role)) return { response: NextResponse.json({ error: "Não autorizado." }, { status: 403 }) };
  if (session.user.role === "admin" || session.user.role === "super_admin") return { session };
  const teacher = session.user.email ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) }) : null;
  if (!teacher || teacher.role !== "professor") return { response: NextResponse.json({ error: "Professor não encontrado." }, { status: 403 }) };
  if (courseId !== undefined && !(await canManageCourse(session, courseId))) {
    return { response: NextResponse.json({ error: "Você não tem acesso a este curso." }, { status: 403 }) };
  }
  return { session, teacher };
}

export async function GET() {
  try {
    const access = await getAccess();
    if (access.response) return access.response;
    const allActivities = await db.query.activities.findMany({ with: { course: true }, orderBy: [desc(activities.createdAt)] });
    if (access.session?.user?.role === "admin" || access.session?.user?.role === "super_admin") {
      return NextResponse.json({ activities: allActivities.map(serializeActivity) });
    }
    const allowedCourseIds = new Set<number>();
    for (const activity of allActivities) {
      if (activity.courseId && await canManageCourse(access.session!, activity.courseId)) {
        allowedCourseIds.add(activity.courseId);
      }
    }
    const filtered = allActivities.filter((activity) => allowedCourseIds.has(activity.courseId));
    return NextResponse.json({ activities: filtered.map(serializeActivity) });
  } catch (error) { console.error("Erro ao carregar atividades:", error); return NextResponse.json({ error: "Não foi possível carregar as atividades." }, { status: 500 }); }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const activityId = Number(body.id);
    if (!Number.isInteger(activityId) || activityId <= 0) return NextResponse.json({ error: "ID da atividade é obrigatório." }, { status: 400 });
    const existing = await db.query.activities.findFirst({ where: eq(activities.id, activityId) });
    if (!existing) return NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 });
    const access = await getAccess(existing.courseId);
    if (access.response) return access.response;
    const current = (existing.metadata || {}) as TaskMetadata;
    const nextMetadata: TaskMetadata = { ...current, ...(body.tag !== undefined ? { tag: String(body.tag).trim() || undefined } : {}), ...(body.status !== undefined ? { status: body.status === "completed" ? "completed" : "pending" } : {}), ...(body.subtasks !== undefined ? { subtasks: body.subtasks } : {}), ...(body.attachments !== undefined ? { attachments: body.attachments } : {}), ...(body.order !== undefined ? { order: Number(body.order) } : {}) };
    // Amarração aula a aula: sessão precisa ser do mesmo curso da
    // atividade; fase/obrigatória/vale-nota validados no servidor.
    let sessionId: number | null | undefined;
    if (body.sessionId !== undefined) {
      if (body.sessionId === null || body.sessionId === "") {
        sessionId = null;
      } else {
        const parsedSessionId = Number(body.sessionId);
        if (!Number.isInteger(parsedSessionId) || parsedSessionId <= 0) return NextResponse.json({ error: "Sessão da trilha inválida." }, { status: 400 });
        const [trailSession] = await db.select({ id: courseSessions.id }).from(courseSessions).where(and(eq(courseSessions.id, parsedSessionId), eq(courseSessions.courseId, existing.courseId), isNull(courseSessions.deletedAt))).limit(1);
        if (!trailSession) return NextResponse.json({ error: "Sessão não pertence ao curso desta atividade." }, { status: 400 });
        sessionId = parsedSessionId;
      }
    }
    if (body.phase !== undefined && body.phase !== null && !isSessionPhase(body.phase)) {
      return NextResponse.json({ error: "Fase da sessão inválida." }, { status: 400 });
    }
    const [updated] = await db.update(activities).set({ title: body.title !== undefined ? String(body.title).trim() : undefined, description: body.description === undefined ? undefined : body.description === null ? null : sanitizeAssessmentHtml(String(body.description)), dueDate: body.dueDate === null || body.dueDate === "" ? null : body.dueDate !== undefined ? new Date(body.dueDate) : undefined, type: body.type || undefined, metadata: nextMetadata, sessionId, phase: body.phase === undefined ? undefined : body.phase, required: typeof body.required === "boolean" ? body.required : undefined, graded: typeof body.graded === "boolean" ? body.graded : undefined }).where(eq(activities.id, activityId)).returning();
    return NextResponse.json({ success: true, activity: serializeActivity(updated) });
  } catch (error) { console.error("Erro ao atualizar atividade:", error); return NextResponse.json({ error: "Não foi possível atualizar a atividade." }, { status: 500 }); }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "ID da atividade é obrigatório." }, { status: 400 });
    const existing = await db.query.activities.findFirst({ where: eq(activities.id, id) });
    if (!existing) return NextResponse.json({ error: "Atividade não encontrada." }, { status: 404 });
    const access = await getAccess(existing.courseId);
    if (access.response) return access.response;
    return NextResponse.json({ error: "Arquive a tarefa primeiro e exclua definitivamente com confirmação EXCLUIR." }, { status: 409 });
    return NextResponse.json({ success: true });
  } catch (error) { console.error("Erro ao excluir atividade:", error); return NextResponse.json({ error: "Não foi possível excluir a atividade." }, { status: 500 }); }
}
