import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ilike, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { activities, courses, enrollments, lessonProgress, lessons, materials, modules } from "@/drizzle/schema";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import {
  listCourseMediaObjects,
  uploadCourseMedia,
} from "@/lib/course-media-storage";
import { readLimitedFormData, readLimitedJsonObject } from "@/lib/api-body";
import { COURSE_MEDIA_MAX_BYTES } from "@/lib/course-media-storage";
import catalog from "@/lib/gramatica-a2-conteudo.json";
import registry from "@/lib/gramatica-a2-registro-midia.json";
import {
  buildLessonActivities,
  buildLessonFields,
  buildLessonMaterials,
  classifyGramaticaLesson,
} from "@/lib/gramatica-a2-builders.mjs";

export const dynamic = "force-dynamic";

/**
 * Operação única da Gramática Prática A2 (24/12/2026, ordem de Anderson:
 * integrar mídia, publicar, aplicar banco, testar e zerar dados de teste).
 *
 * Por que uma rota e não um script com credencial: SUPABASE_URL,
 * SUPABASE_SERVICE_ROLE_KEY e NEON_DATABASE_URL vivem só no servidor da
 * Vercel (Production). Esta rota roda lá dentro, atrás de requireSuperAdmin,
 * sem nenhuma credencial sair do servidor.
 *
 * Ações (todas superadmin, com limite de requisições):
 * - GET: estado + plano (dry-run): curso, aulas vazias/preenchidas,
 *   atividades/materiais existentes e mídia presente no bucket privado.
 * - POST multipart {action=upload-media, objectPath, file}: sobe UM dos
 *   60 itens registrados, só se bytes+sha256 baterem com o registro
 *   (allowlist fechada; gabarito vai para gramatica-a2/gabaritos/ no
 *   bucket privado, nunca público).
 * - POST JSON {action:"apply", dryRun:true}: só relata o plano.
 * - POST JSON {action:"apply", dryRun:false, createMissingLessons?}:
 *   transação única, só preenche aula vazia, atividades/materiais
 *   idempotentes por tag/título, sem mudar preço/matrícula/progresso.
 *   Recusa aplicar se a mídia não estiver 60/60 no bucket.
 *   Se o curso tiver menos de 12 aulas, só cria as faltantes (no último
 *   módulo, na ordem) com createMissingLessons:true explícito.
 * - Completar aulas rasas existentes (aprovação de Anderson em
 *   26/12/2026): completeExistingLessons:true + backupHash do dry-run
 *   atual. Atualiza a MESMA linha da aula (id/módulo/ordem intactos,
 *   título vira o do catálogo), insere só atividades/materiais
 *   faltantes e nunca apaga nada — matrículas e progresso por
 *   lessonId preservados. Sem backupHash conferindo, recusa (409).
 */

type RegistryItem = {
  objectPath: string;
  bytes: number;
  sha256: string;
  tipo: string;
  aula: number;
};
const REGISTRY = registry as unknown as RegistryItem[];
const REGISTRY_BY_PATH = new Map(REGISTRY.map((item) => [item.objectPath, item]));

type CatalogLesson = (typeof catalog.lessons)[number];

async function loadPlan() {
  const found = await db
    .select({
      id: courses.id,
      title: courses.title,
      level: courses.level,
      isFree: courses.isFree,
      price: courses.price,
    })
    .from(courses)
    .where(and(ilike(courses.title, `%${catalog.courseTitleContains}%`), isNull(courses.deletedAt)))
    .orderBy(asc(courses.id));
  if (found.length !== 1) {
    throw new Error(
      `Esperava 1 curso contendo "${catalog.courseTitleContains}", achei ${found.length}. Nada foi alterado.`,
    );
  }
  const course = found[0];
  const courseModules = await db
    .select({ id: modules.id, title: modules.title, order: modules.order })
    .from(modules)
    .where(eq(modules.courseId, course.id))
    .orderBy(asc(modules.order), asc(modules.id));
  const moduleIds = courseModules.map((m) => m.id);
  const rows = moduleIds.length
    ? await db
        .select({
          id: lessons.id,
          moduleId: lessons.moduleId,
          title: lessons.title,
          description: lessons.description,
          content: lessons.content,
          videoUrl: lessons.videoUrl,
          audioUrl: lessons.audioUrl,
          duration: lessons.duration,
          reflectionPrompt: lessons.reflectionPrompt,
          order: lessons.order,
        })
        .from(lessons)
        .where(inArray(lessons.moduleId, moduleIds))
    : [];
  const moduleOrder = new Map(courseModules.map((m, i) => [m.id, i]));
  rows.sort(
    (a, b) =>
      (moduleOrder.get(a.moduleId) ?? 0) - (moduleOrder.get(b.moduleId) ?? 0) ||
      a.order - b.order ||
      a.id - b.id,
  );

  const existingActivities = await db
    .select({ lessonId: activities.lessonId, metadata: activities.metadata })
    .from(activities)
    .where(eq(activities.courseId, course.id));
  const existingTags = new Set(
    existingActivities
      .map((a) => (a.metadata as { tag?: string } | null)?.tag)
      .filter(Boolean) as string[],
  );
  const lessonIds = rows.map((r) => r.id);
  const existingMaterials = lessonIds.length
    ? await db
        .select({ lessonId: materials.lessonId, title: materials.title })
        .from(materials)
        .where(and(inArray(materials.lessonId, lessonIds), isNull(materials.deletedAt)))
    : [];
  const existingMaterialKeys = new Set(
    existingMaterials.map((m) => `${m.lessonId}::${m.title}`),
  );

  const materialTitlesByLesson = new Map<number, Set<string>>();
  for (const m of existingMaterials) {
    if (m.lessonId == null) continue;
    if (!materialTitlesByLesson.has(m.lessonId)) materialTitlesByLesson.set(m.lessonId, new Set());
    materialTitlesByLesson.get(m.lessonId)!.add(m.title);
  }
  const plan = catalog.lessons.map((lesson, index) => {
    const row = rows[index] ?? null;
    const classification = classifyGramaticaLesson(
      row,
      lesson,
      existingTags,
      row ? (materialTitlesByLesson.get(row.id) ?? new Set<string>()) : new Set<string>(),
    ) as "missing" | "empty" | "shallow" | "complete";
    return {
      lesson: lesson as CatalogLesson,
      row,
      classification,
      isEmpty: classification === "empty",
      missing: classification === "missing",
    };
  });

  // Contagens de preservação: completar não pode mexer nisto.
  const enrollmentRows = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(eq(enrollments.courseId, course.id));
  const progressRows = lessonIds.length
    ? await db
        .select({ id: lessonProgress.id })
        .from(lessonProgress)
        .where(inArray(lessonProgress.lessonId, lessonIds))
    : [];
  const preservation = {
    enrollments: enrollmentRows.length,
    lessonProgressRows: progressRows.length,
  };
  // Snapshot de backup das aulas atuais (superadmin baixa antes de
  // aplicar; o hash amarra o apply ao dry-run conferido).
  const backup = {
    courseId: course.id,
    preservation,
    lessons: rows.map((r) => ({
      id: r.id,
      moduleId: r.moduleId,
      order: r.order,
      title: r.title,
      description: r.description,
      content: r.content,
      videoUrl: r.videoUrl,
      audioUrl: r.audioUrl,
      duration: r.duration,
      reflectionPrompt: r.reflectionPrompt,
    })),
    activityTags: [...existingTags].sort(),
    materialKeys: [...existingMaterialKeys].sort(),
  };
  const backupHash = createHash("sha256").update(JSON.stringify(backup)).digest("hex");

  let mediaPresent: string[] = [];
  let mediaError: string | null = null;
  try {
    mediaPresent = await listCourseMediaObjects("gramatica-a2");
  } catch (error) {
    mediaError = error instanceof Error ? error.message : "erro ao listar mídia";
  }
  const presentSet = new Set(mediaPresent);
  const mediaMissing = REGISTRY.filter((item) => !presentSet.has(item.objectPath)).map(
    (item) => item.objectPath,
  );

  return {
    course,
    courseModules,
    rows,
    plan,
    existingTags,
    existingMaterialKeys,
    preservation,
    backup,
    backupHash,
    media: {
      expected: REGISTRY.length,
      present: REGISTRY.length - mediaMissing.length,
      missing: mediaMissing,
      error: mediaError,
    },
  };
}

function planReport(state: Awaited<ReturnType<typeof loadPlan>>) {
  return {
    course: state.course,
    lessonsInDb: state.rows.length,
    lessonsInCatalog: catalog.lessons.length,
    media: state.media,
    preservation: state.preservation,
    backupHash: state.backupHash,
    backup: state.backup,
    lessons: state.plan.map(({ lesson, row, classification }) => ({
      order: lesson.order,
      dbLessonId: row?.id ?? null,
      dbTitle: row?.title ?? null,
      classification,
      action:
        classification === "missing"
          ? "criar (só com createMissingLessons)"
          : classification === "empty"
            ? "preencher"
            : classification === "shallow"
              ? "completar com o pacote (só com completeExistingLessons + backupHash)"
              : "completa, não tocar",
      activitiesToInsert: buildLessonActivities(lesson).filter(
        (a: { metadata: { tag: string } }) => !state.existingTags.has(a.metadata.tag),
      ).length,
      materialsToInsert: row
        ? buildLessonMaterials(lesson).filter(
            (m: { title: string }) =>
              !state.existingMaterialKeys.has(`${row.id}::${m.title}`),
          ).length
        : buildLessonMaterials(lesson).length,
    })),
  };
}

export async function GET() {
  const session = await requireSuperAdmin();
  if (!session) return NextResponse.json({ error: "Acesso restrito." }, { status: 403 });
  try {
    const state = await loadPlan();
    return NextResponse.json({ ok: true, dryRun: true, ...planReport(state) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro ao montar o plano." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await requireSuperAdmin();
  if (!session?.user?.id) return NextResponse.json({ error: "Acesso restrito." }, { status: 403 });
  if (!(await allowLimitedRequest("admin-gramatica-a2", String(session.user.id), 120))) {
    return NextResponse.json({ error: "Muitas solicitações em pouco tempo." }, { status: 429 });
  }
  const contentType = request.headers.get("content-type") || "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const parsedForm = await readLimitedFormData(request, COURSE_MEDIA_MAX_BYTES + 512 * 1024);
      if (!parsedForm.ok) return NextResponse.json({ error: parsedForm.error }, { status: parsedForm.status });
      const form = parsedForm.formData;
      if (form.get("action") !== "upload-media") {
        return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
      }
      const objectPath = String(form.get("objectPath") || "");
      const expected = REGISTRY_BY_PATH.get(objectPath);
      if (!expected) {
        return NextResponse.json(
          { error: "Arquivo fora do registro de mídia da Gramática A2." },
          { status: 400 },
        );
      }
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Nenhum arquivo enviado." }, { status: 400 });
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      if (bytes.byteLength !== expected.bytes || sha256 !== expected.sha256) {
        return NextResponse.json(
          { error: `Arquivo não confere com o registro (bytes/sha256): ${objectPath}` },
          { status: 400 },
        );
      }
      const uploaded = await uploadCourseMedia(objectPath, bytes);
      return NextResponse.json({ ok: true, uploaded });
    }

    const parsedJson = await readLimitedJsonObject(request, 4096);
    if (!parsedJson.ok) return NextResponse.json({ error: parsedJson.error }, { status: parsedJson.status });
    const body = parsedJson.value as {
      action?: string;
      dryRun?: boolean;
      createMissingLessons?: boolean;
      completeExistingLessons?: boolean;
      backupHash?: string;
    };
    if (body.action !== "apply") {
      return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    }
    const state = await loadPlan();
    const report = planReport(state);
    if (body.dryRun !== false) {
      return NextResponse.json({ ok: true, dryRun: true, ...report });
    }
    if (state.media.present !== state.media.expected) {
      return NextResponse.json(
        {
          error: `Mídia incompleta no bucket privado (${state.media.present}/${state.media.expected}). Suba os itens faltantes antes de aplicar.`,
          media: state.media,
        },
        { status: 409 },
      );
    }
    const missingCount = state.plan.filter((p) => p.missing).length;
    if (missingCount > 0 && body.createMissingLessons !== true) {
      return NextResponse.json(
        {
          error: `Curso tem ${state.rows.length} aulas e o catálogo tem ${catalog.lessons.length}. Confirme createMissingLessons:true para criar as ${missingCount} faltantes, ou aplique só nas existentes com decisão registrada.`,
          ...report,
        },
        { status: 409 },
      );
    }
    const shallowCount = state.plan.filter((p) => p.classification === "shallow").length;
    if (shallowCount > 0 && body.completeExistingLessons === true && body.backupHash !== state.backupHash) {
      return NextResponse.json(
        {
          error:
            "Backup não confere com o estado atual. Rode o dry-run, baixe/registre o backup e aplique com o backupHash dele.",
          ...report,
        },
        { status: 409 },
      );
    }
    if (missingCount > 0 && state.courseModules.length === 0) {
      return NextResponse.json(
        { error: "Curso sem módulo: não há onde criar as aulas faltantes." },
        { status: 409 },
      );
    }

    const summary = {
      lessonsFilled: 0,
      lessonsCompletedExisting: 0,
      lessonsCreated: 0,
      activitiesInserted: 0,
      materialsInserted: 0,
      skipped: 0,
      preservationBefore: state.preservation,
    };
    await db.transaction(async (tx) => {
      const lastModule = state.courseModules[state.courseModules.length - 1];
      const maxOrder = state.rows.reduce((max, r) => Math.max(max, r.order), 0);
      let createdOrder = maxOrder;
      for (const { lesson, row, classification, missing } of state.plan) {
        let lessonId = row?.id ?? null;
        const completingExisting =
          classification === "shallow" && body.completeExistingLessons === true;
        if (missing) {
          createdOrder += 1;
          const inserted = await tx
            .insert(lessons)
            .values({
              moduleId: lastModule.id,
              title: lesson.titleSuggested,
              order: createdOrder,
            })
            .returning({ id: lessons.id });
          lessonId = inserted[0].id;
          summary.lessonsCreated += 1;
        } else if (classification !== "empty" && !completingExisting) {
          summary.skipped += 1;
          continue;
        }
        if (!lessonId) continue;
        const fields = buildLessonFields(lesson);
        await tx
          .update(lessons)
          .set({
            // Completar troca o título genérico pelo do catálogo na
            // MESMA linha; id/módulo/ordem (e progresso) intactos.
            ...(completingExisting ? { title: lesson.titleSuggested } : {}),
            description: fields.description,
            content: fields.content,
            audioUrl: fields.audioUrl,
            videoUrl: fields.videoUrl,
            duration: fields.duration,
            reflectionPrompt: fields.reflectionPrompt,
            evidenceConfig: fields.evidenceConfig as typeof lessons.$inferInsert.evidenceConfig,
            updatedAt: new Date(),
          })
          .where(eq(lessons.id, lessonId));
        summary.lessonsFilled += 1;
        if (completingExisting) summary.lessonsCompletedExisting += 1;

        for (const activity of buildLessonActivities(lesson)) {
          if (state.existingTags.has(activity.metadata.tag)) continue;
          await tx.insert(activities).values({
            courseId: state.course.id,
            title: activity.title,
            description: activity.description,
            type: activity.type as typeof activities.$inferInsert.type,
            esaStage: activity.esaStage,
            lessonId,
            metadata: activity.metadata as typeof activities.$inferInsert.metadata,
          });
          state.existingTags.add(activity.metadata.tag);
          summary.activitiesInserted += 1;
        }
        for (const material of buildLessonMaterials(lesson)) {
          const key = `${lessonId}::${material.title}`;
          if (state.existingMaterialKeys.has(key)) continue;
          await tx.insert(materials).values({
            title: material.title,
            description: material.description,
            category: material.category,
            level: material.level,
            fileUrl: material.fileUrl,
            lessonId,
            isPublic: false,
            courseId: state.course.id,
            audience: material.audience,
            kind: material.kind,
            phase: material.phase,
            altText: material.altText,
            downloadable: material.downloadable,
            printInClass: Boolean(material.printInClass),
            price: "0",
          });
          state.existingMaterialKeys.add(key);
          summary.materialsInserted += 1;
        }
      }
    });
    return NextResponse.json({ ok: true, dryRun: false, summary, ...report });
  } catch (error) {
    console.error("Erro na operação Gramática A2:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erro interno." },
      { status: 500 },
    );
  }
}
