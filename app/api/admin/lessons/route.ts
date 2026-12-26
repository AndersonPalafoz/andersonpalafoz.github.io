import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { getLessonPedagogy, withLessonPedagogy } from "@/lib/lesson-pedagogy";
import { assessLessonContent } from "@/lib/lesson-content";
import { activities, courses, lessons, materials, modules } from "@/drizzle/schema";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { getArchivedIds } from "@/lib/lifecycle-archive";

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

    const includeArchived = new URL(request.url).searchParams.get("includeArchived") === "true";
    const [archivedModules, archivedLessons] = await Promise.all([getArchivedIds("module"), getArchivedIds("lesson")]);
    const courseModules = (await db.query.modules.findMany({ where: eq(modules.courseId, courseId), orderBy: asc(modules.order) }))
      .map((mod) => ({ ...mod, archived: archivedModules.has(mod.id) }))
      .filter((mod) => includeArchived || !mod.archived);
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
        if (!includeArchived && archivedLessons.has(lesson.id)) continue;
        allLessons.push({ ...lesson, archived: archivedLessons.has(lesson.id), pedagogy: getLessonPedagogy(lesson.content), moduleId: mod.id, moduleTitle: mod.title, moduleArchived: mod.archived, materials: linkedMaterials, materialUrl: linkedMaterials[0]?.fileUrl || null, activityCount: linkedActivities.length, completeness });
      }
    }
    return NextResponse.json({ lessons: allLessons, modules: courseModules });
  } catch (error) {
    console.error("Error fetching lessons:", error);
    return NextResponse.json({ error: "Não foi possível carregar as aulas." }, { status: 500 });
  }
}
