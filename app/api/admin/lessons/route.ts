import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireSuperAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { getLessonPedagogy, withLessonPedagogy } from "@/lib/lesson-pedagogy";
import { assessLessonContent } from "@/lib/lesson-content";
import { activities, courses, lessons, materials, modules } from "@/drizzle/schema";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { auditTrash, describeLessonModuleImpact, getLessonModuleImpact, isLessonTrashContainer, LESSON_TRASH_MARKER, lessonTrashOriginModuleId, permanentlyDeleteLessons, syncCourseModuleCount, trashCourseId } from "@/lib/lesson-module-trash";

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { courseId, moduleId, moduleTitle, title, description, videoUrl, audioUrl, duration, content, order, materialUrl, materialTitle, materialCategory, materialLevel, learningObjectives, evidenceOfLearning } = body;
    const parsedCourseId = Number(courseId);
    if (!Number.isInteger(parsedCourseId) || parsedCourseId <= 0 || typeof title !== "string" || !title.trim()) return NextResponse.json({ error: "courseId e title são obrigatórios" }, { status: 400 });
    if (moduleTitle !== undefined && moduleTitle !== null && typeof moduleTitle !== "string") {
      return NextResponse.json({ error: "O título do módulo é inválido." }, { status: 400 });
    }
    // Ordem/duração livres gravavam lixo (negativo, fração, texto virando
    // padrão silencioso): quando informadas, precisam ser inteiros sãos.
    const parsedDuration = duration === undefined || duration === null ? 15 : Number(duration);
    if (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > 1440) {
      return NextResponse.json({ error: "A duração da aula deve ser um número inteiro de minutos entre 1 e 1440." }, { status: 400 });
    }
    const parsedOrder = order === undefined || order === null ? null : Number(order);
    if (parsedOrder !== null && (!Number.isInteger(parsedOrder) || parsedOrder < 1 || parsedOrder > 10000)) {
      return NextResponse.json({ error: "A ordem da aula deve ser um número inteiro a partir de 1." }, { status: 400 });
    }
    const parsedModuleId = moduleId === undefined || moduleId === null || moduleId === "" ? null : Number(moduleId);
    if (parsedModuleId !== null && (!Number.isInteger(parsedModuleId) || parsedModuleId <= 0)) {
      return NextResponse.json({ error: "O módulo informado é inválido." }, { status: 400 });
    }

    // Curso inexistente ou na lixeira não aceita aula nova.
    const course = await db.query.courses.findFirst({
      where: and(eq(courses.id, parsedCourseId), isNull(courses.deletedAt)),
      columns: { id: true },
    });
    if (!course) return NextResponse.json({ error: "Curso não encontrado ou na lixeira." }, { status: 404 });

    const normalizedAudioUrl = typeof audioUrl === "string" ? audioUrl.trim() : "";
    if (normalizedAudioUrl && !/^learning-audio\/teacher-listening\/[1-9]\d*\/[a-zA-Z0-9-]+\.(webm|ogg|mp3|wav|mp4)$/.test(normalizedAudioUrl)) {
      try {
        const parsedAudioUrl = new URL(normalizedAudioUrl);
        if (!['http:', 'https:'].includes(parsedAudioUrl.protocol)) throw new Error();
      } catch {
        return NextResponse.json({ error: "A URL do áudio deve começar com http:// ou https://." }, { status: 400 });
      }
    }

    // moduleId explícito precisa pertencer a este curso: módulo de outro
    // curso (ou inexistente) é erro, nunca vira módulo novo em silêncio.
    let targetModule = parsedModuleId
      ? await db.query.modules.findFirst({ where: and(eq(modules.id, parsedModuleId), eq(modules.courseId, parsedCourseId)) })
      : null;
    if (parsedModuleId && !targetModule) {
      return NextResponse.json({ error: "O módulo informado não pertence a este curso." }, { status: 400 });
    }
    if (!targetModule && moduleTitle?.trim()) {
      targetModule = await db.query.modules.findFirst({ where: and(eq(modules.courseId, parsedCourseId), eq(modules.title, moduleTitle.trim())) });
    }
    if (!targetModule) {
      const existingModules = await db.query.modules.findMany({ where: eq(modules.courseId, parsedCourseId) });
      const createdModules = await db.insert(modules).values({
        courseId: parsedCourseId,
        title: moduleTitle?.trim() || `Módulo ${existingModules.length + 1}`,
        description: "Módulo criado a partir do construtor de aulas",
        order: existingModules.length + 1,
      }).returning();
      targetModule = createdModules[0];
    }

    const existingLessons = await db.query.lessons.findMany({ where: eq(lessons.moduleId, targetModule.id) });
    const createdLessons = await db.insert(lessons).values({
      moduleId: targetModule.id,
      title: title.trim(),
      description: typeof description === "string" ? description.trim() : "",
      videoUrl: typeof videoUrl === "string" ? videoUrl.trim() : "",
      audioUrl: normalizedAudioUrl || "",
      duration: parsedDuration,
      order: parsedOrder ?? existingLessons.length + 1,
      content: withLessonPedagogy(content, { learningObjectives, evidenceOfLearning }),
    }).returning();

    let material = null;
    if (typeof materialUrl === "string" && materialUrl.trim()) {
      material = (await db.insert(materials).values({
        title: materialTitle?.trim() || `Material de apoio — ${title.trim()}`,
        description: `Material complementar da aula ${title.trim()}`,
        category: materialCategory?.trim() || "Material de apoio",
        level: materialLevel?.trim() || "A1",
        fileUrl: materialUrl.trim(),
        lessonId: createdLessons[0].id,
        courseId: parsedCourseId,
        isPublic: false,
      }).returning())[0];
    }

    return NextResponse.json({ lesson: createdLessons[0], module: targetModule, material }, { status: 201 });
  } catch (error) {
    console.error("Error creating lesson:", error);
    return NextResponse.json({ error: "Não foi possível criar a aula." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json() as {
      courseId?: number;
      lessonIds?: number[];
      lessonId?: number;
      learningObjectives?: string[] | string;
      evidenceOfLearning?: string[] | string;
    };
    const courseId = Number(body.courseId);
    const requestedLessonId = Number(body.lessonId);
    const isPedagogyUpdate = Number.isInteger(requestedLessonId) && requestedLessonId > 0
      && (body.learningObjectives !== undefined || body.evidenceOfLearning !== undefined);

    if (isPedagogyUpdate) {
      if (!Number.isInteger(courseId) || courseId <= 0) {
        return NextResponse.json({ error: "courseId válido é obrigatório para atualizar a proposta pedagógica." }, { status: 400 });
      }
      const courseModules = await db.query.modules.findMany({ where: eq(modules.courseId, courseId) });
      const moduleIds = courseModules.map((module) => module.id);
      const lesson = moduleIds.length
        ? await db.query.lessons.findFirst({ where: and(eq(lessons.id, requestedLessonId), inArray(lessons.moduleId, moduleIds)) })
        : null;
      if (!lesson) return NextResponse.json({ error: "A aula não pertence ao curso informado." }, { status: 404 });

      const updated = (await db.update(lessons).set({
        content: withLessonPedagogy(lesson.content, {
          learningObjectives: body.learningObjectives ?? getLessonPedagogy(lesson.content).learningObjectives,
          evidenceOfLearning: body.evidenceOfLearning ?? getLessonPedagogy(lesson.content).evidenceOfLearning,
        }),
        updatedAt: new Date(),
      }).where(eq(lessons.id, lesson.id)).returning())[0];

      return NextResponse.json({ lesson: { ...updated, pedagogy: getLessonPedagogy(updated.content) } });
    }

    const lessonIds = Array.isArray(body.lessonIds) ? body.lessonIds.map(Number) : [];
    if (!Number.isInteger(courseId) || courseId <= 0 || lessonIds.length === 0 || lessonIds.some((id) => !Number.isInteger(id) || id <= 0) || new Set(lessonIds).size !== lessonIds.length) {
      return NextResponse.json({ error: "courseId e lessonIds válidos são obrigatórios." }, { status: 400 });
    }

    const courseModules = await db.query.modules.findMany({ where: eq(modules.courseId, courseId) });
    const moduleIds = courseModules.map((module) => module.id);
    if (!moduleIds.length) return NextResponse.json({ error: "Curso sem módulos persistidos." }, { status: 404 });

    const existingLessons = await db.query.lessons.findMany({ where: and(inArray(lessons.id, lessonIds), inArray(lessons.moduleId, moduleIds)) });
    if (existingLessons.length !== lessonIds.length) return NextResponse.json({ error: "A lista contém aulas que não pertencem ao curso informado." }, { status: 400 });

    const lessonsById = new Map(existingLessons.map((lesson) => [lesson.id, lesson]));
    const nextOrderByModule = new Map<number, number>();
    await db.transaction(async (transaction) => {
      for (const lessonId of lessonIds) {
        const lesson = lessonsById.get(lessonId);
        if (!lesson) continue;
        const nextOrder = (nextOrderByModule.get(lesson.moduleId) || 0) + 1;
        nextOrderByModule.set(lesson.moduleId, nextOrder);
        await transaction.update(lessons).set({ order: nextOrder, updatedAt: new Date() }).where(eq(lessons.id, lessonId));
      }
    });

    return NextResponse.json({ message: "Ordem das aulas salva no banco de dados." });
  } catch (error) {
    console.error("Error reordering lessons:", error);
    return NextResponse.json({ error: "Não foi possível salvar a ordem das aulas." }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const courseId = Number(new URL(request.url).searchParams.get("courseId"));
    if (!Number.isInteger(courseId) || courseId <= 0) return NextResponse.json({ error: "courseId é obrigatório" }, { status: 400 });

    const mode = new URL(request.url).searchParams.get("mode");
    const courseModules = mode === "trash"
      ? (await db.query.modules.findMany({ where: eq(modules.courseId, trashCourseId(courseId)), orderBy: asc(modules.order) })).filter(isLessonTrashContainer)
      : await db.query.modules.findMany({ where: eq(modules.courseId, courseId), orderBy: asc(modules.order) });
    const allLessons = [];
    for (const mod of courseModules) {
      const modLessons = await db.query.lessons.findMany({ where: eq(lessons.moduleId, mod.id), orderBy: asc(lessons.order) });
      for (const lesson of modLessons) {
        const linkedMaterials = await db.select().from(materials).where(eq(materials.lessonId, lesson.id));
        const linkedActivities = await db.select({ id: activities.id, type: activities.type, esaStage: activities.esaStage }).from(activities).where(eq(activities.lessonId, lesson.id));
        const completeness = assessLessonContent({
          title: lesson.title, description: lesson.description, content: lesson.content,
          videoUrl: lesson.videoUrl, audioUrl: lesson.audioUrl,
          activities: linkedActivities,
          materialCount: linkedMaterials.filter((material) => !material.deletedAt).length,
        });
        allLessons.push({ ...lesson, pedagogy: getLessonPedagogy(lesson.content), moduleId: mod.id, moduleTitle: mod.title, materials: linkedMaterials, materialUrl: linkedMaterials[0]?.fileUrl || null, activityCount: linkedActivities.length, completeness });
      }
    }
    return NextResponse.json({ lessons: allLessons, modules: courseModules });
  } catch (error) {
    console.error("Error fetching lessons:", error);
    return NextResponse.json({ error: "Não foi possível carregar as aulas." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const params = new URL(request.url).searchParams;
    const courseId = Number(params.get("courseId"));
    const lessonId = Number(params.get("lessonId"));
    const permanent = params.get("permanent") === "true";
    const restore = params.get("restore") === "true";
    const confirmImpact = params.get("confirmImpact") === "true";
    if (!Number.isInteger(courseId) || courseId <= 0 || !Number.isInteger(lessonId) || lessonId <= 0) {
      return NextResponse.json({ error: "courseId e lessonId válidos são obrigatórios." }, { status: 400 });
    }
    if (permanent && !(await requireSuperAdmin())) {
      return NextResponse.json({ error: "A exclusão definitiva de aula é exclusiva do superadministrador." }, { status: 403 });
    }
    const lesson = await db.query.lessons.findFirst({ where: eq(lessons.id, lessonId) });
    if (!lesson) return NextResponse.json({ error: "Aula não encontrada." }, { status: 404 });
    const lessonModule = await db.query.modules.findFirst({ where: eq(modules.id, lesson.moduleId) });
    if (!lessonModule) return NextResponse.json({ error: "Módulo da aula não encontrado." }, { status: 404 });
    const inTrash = isLessonTrashContainer(lessonModule) && lessonModule.courseId === trashCourseId(courseId);
    const inModuleTrash = lessonModule.courseId === trashCourseId(courseId) && !isLessonTrashContainer(lessonModule);
    if (!inTrash && !inModuleTrash && lessonModule.courseId !== courseId) {
      return NextResponse.json({ error: "A aula não pertence ao curso informado." }, { status: 404 });
    }
    if ((permanent || restore) && !inTrash) {
      return NextResponse.json({ error: inModuleTrash ? "Esta aula está na lixeira junto do módulo. Restaure ou exclua o módulo." : "Esta aula não está na lixeira. Mova-a para a lixeira antes de restaurar ou excluir definitivamente.", code: "LESSON_NOT_IN_TRASH" }, { status: 409 });
    }
    if (!permanent && !restore && inTrash) {
      return NextResponse.json({ error: "Esta aula já está na lixeira.", code: "LESSON_ALREADY_IN_TRASH" }, { status: 409 });
    }
    if (inModuleTrash && !permanent && !restore) {
      return NextResponse.json({ error: "Esta aula já está na lixeira junto do módulo.", code: "LESSON_ALREADY_IN_TRASH" }, { status: 409 });
    }

    const impact = await getLessonModuleImpact(courseId, [lessonId]);

    if (restore) {
      const originId = lessonTrashOriginModuleId(lessonModule.description);
      let target = originId ? await db.query.modules.findFirst({ where: eq(modules.id, originId) }) : null;
      if (!target) {
        const active = await db.query.modules.findMany({ where: eq(modules.courseId, courseId) });
        [target] = await db.insert(modules).values({
          courseId,
          title: lessonModule.title,
          description: "Módulo recriado ao restaurar aula da lixeira",
          order: active.length + 1,
        }).returning();
      }
      const [restored] = await db.update(lessons).set({ moduleId: target.id, updatedAt: new Date() }).where(eq(lessons.id, lessonId)).returning();
      const remaining = await db.query.lessons.findMany({ where: eq(lessons.moduleId, lessonModule.id), columns: { id: true } });
      if (remaining.length === 0) await db.delete(modules).where(eq(modules.id, lessonModule.id));
      const moduleCount = await syncCourseModuleCount(courseId);
      await auditTrash(session.user.email, "restore_lesson", lesson.title, `Aula restaurada da lixeira para o módulo ${target.title}; vínculos: ${describeLessonModuleImpact(impact)}.`);
      return NextResponse.json({ lesson: restored, moduleCount, impact, message: "Aula restaurada." });
    }

    if (permanent) {
      if (impact.blockingTotal > 0) {
        return NextResponse.json({ error: `Exclusão definitiva bloqueada: esta aula tem ${describeLessonModuleImpact(impact)}. Mantenha-a na lixeira para preservar progresso e anotações.`, code: "LESSON_DELETE_BLOCKED_BY_PROGRESS", impact }, { status: 409 });
      }
      if (impact.confirmTotal > 0 && !confirmImpact) {
        return NextResponse.json({ error: `Confirme a exclusão definitiva: ${describeLessonModuleImpact(impact)}.`, code: "LESSON_DELETE_CONFIRM_IMPACT", impact }, { status: 409 });
      }
      await permanentlyDeleteLessons([lessonId]);
      const remaining = await db.query.lessons.findMany({ where: eq(lessons.moduleId, lessonModule.id), columns: { id: true } });
      if (remaining.length === 0) await db.delete(modules).where(eq(modules.id, lessonModule.id));
      const moduleCount = await syncCourseModuleCount(courseId);
      await auditTrash(session.user.email, "permanent_delete_lesson", lesson.title, `Aula excluída definitivamente da lixeira; vínculos: ${describeLessonModuleImpact(impact)}.`);
      return NextResponse.json({ deletedLessonId: lessonId, moduleCount, impact, message: "Aula excluída definitivamente." });
    }

    if (impact.confirmTotal > 0 && !confirmImpact) {
      return NextResponse.json({ error: `Confirme mover para a lixeira: ${describeLessonModuleImpact(impact)}. Quem está matriculado perde o acesso a esta aula enquanto ela estiver na lixeira; progresso e anotações ficam guardados.`, code: "LESSON_TRASH_CONFIRM_IMPACT", impact }, { status: 409 });
    }
    let container = (await db.query.modules.findMany({ where: eq(modules.courseId, trashCourseId(courseId)) }))
      .find((row) => isLessonTrashContainer(row) && lessonTrashOriginModuleId(row.description) === lessonModule.id);
    if (!container) {
      [container] = await db.insert(modules).values({
        courseId: trashCourseId(courseId),
        title: lessonModule.title,
        description: `${LESSON_TRASH_MARKER}${lessonModule.id}]]`,
        order: lessonModule.order,
      }).returning();
    }
    const [trashed] = await db.update(lessons).set({ moduleId: container.id, updatedAt: new Date() }).where(eq(lessons.id, lessonId)).returning();
    const moduleCount = await syncCourseModuleCount(courseId);
    await auditTrash(session.user.email, "soft_delete_lesson", lesson.title, `Aula movida para a lixeira; vínculos: ${describeLessonModuleImpact(impact)}.`);
    return NextResponse.json({ lesson: trashed, moduleCount, impact, message: "Aula movida para a lixeira." });
  } catch (error) {
    console.error("Error deleting lesson:", error);
    return NextResponse.json({ error: "Não foi possível excluir a aula." }, { status: 500 });
  }
}
