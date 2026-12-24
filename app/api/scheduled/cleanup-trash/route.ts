import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import * as schema from "@/drizzle/schema";
import { and, eq, lt, isNotNull } from "drizzle-orm";
import { sdk } from "@/server/_core/sdk";
import { getCourseDeletionImpact } from "@/lib/course-deletion-impact";
import { getMaterialDeletionImpact } from "@/lib/material-deletion-impact";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await sdk.authenticateRequest(request);
    if (!user.isCron || !user.taskUid) {
      return NextResponse.json({ error: "Acesso restrito a tarefas agendadas (Heartbeat)." }, { status: 403 });
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // Limpeza automática de cursos expirados na lixeira. Curso com
    // matrícula/compra/cortesia/certificado NUNCA é apagado pelo cron:
    // fica na lixeira até o superadmin resolver os vínculos (antes, a
    // exclusão caía em cascata nas matrículas ou travava na FK da compra).
    const expiredCandidates = await db
      .select({ id: schema.courses.id })
      .from(schema.courses)
      .where(and(isNotNull(schema.courses.deletedAt), lt(schema.courses.deletedAt, thirtyDaysAgo)));
    const expiredCourses: { id: number }[] = [];
    const keptCourses: number[] = [];
    for (const candidate of expiredCandidates) {
      const impact = await getCourseDeletionImpact(candidate.id);
      if (impact.total > 0) {
        keptCourses.push(candidate.id);
        continue;
      }
      const [deleted] = await db
        .delete(schema.courses)
        .where(eq(schema.courses.id, candidate.id))
        .returning({ id: schema.courses.id });
      if (deleted) expiredCourses.push(deleted);
    }

    // Limpeza automática de materiais expirados na lixeira. Material
    // com cortesia ativa NUNCA é apagado pelo cron (a cortesia cairia em
    // cascata): fica na lixeira até a administração resolver o vínculo.
    const expiredMaterialCandidates = await db
      .select({ id: schema.materials.id })
      .from(schema.materials)
      .where(and(isNotNull(schema.materials.deletedAt), lt(schema.materials.deletedAt, thirtyDaysAgo)));
    const expiredMaterials: { id: number }[] = [];
    const keptMaterials: number[] = [];
    for (const candidate of expiredMaterialCandidates) {
      const impact = await getMaterialDeletionImpact(candidate.id);
      if (impact.blockingTotal > 0) {
        keptMaterials.push(candidate.id);
        continue;
      }
      const [deleted] = await db
        .delete(schema.materials)
        .where(eq(schema.materials.id, candidate.id))
        .returning({ id: schema.materials.id });
      if (deleted) expiredMaterials.push(deleted);
    }

    console.log(`[Trash Cleanup Cron] Removidos permanentemente: ${expiredCourses.length} cursos e ${expiredMaterials.length} materiais.`);

    return NextResponse.json({
      ok: true,
      deletedCourses: expiredCourses.length,
      keptCoursesWithEnrollments: keptCourses,
      deletedMaterials: expiredMaterials.length,
      keptMaterialsWithGrants: keptMaterials,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[Trash Cleanup Cron Error]", error);
    return NextResponse.json(
      {
        error: "Erro interno ao executar limpeza da lixeira.",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
