#!/usr/bin/env node
/**
 * Preenche as 12 aulas-casca de "Gramática Prática e Discurso
 * Comunicativo (ESA Model)" A2 com o conteúdo original de
 * lib/gramatica-a2-conteudo.json (pedido de Anderson em 24/12/2026).
 *
 * Mídia: referências supabase:course-media/... (bucket privado). Suba os
 * 60 itens antes (scripts/subir-midia-gramatica-a2.mjs ou rota superadmin
 * POST /api/admin/gramatica-a2, que é o caminho preferido porque as
 * credenciais vivem só na Vercel). Este script é a alternativa de terminal.
 *
 * Segurança:
 * - Só atualiza aula que está vazia (sem descrição/conteúdo/áudio/vídeo);
 *   aula já preenchida não é sobrescrita.
 * - Atividades/materiais entram só se a tag/título ainda não existir
 *   (idempotente: rodar de novo não duplica).
 * - Não muda preço, matrícula, progresso nem título existente da aula.
 * - Transação única; --dry-run só relata, sem gravar.
 *
 * Uso:
 *   NEON_DATABASE_URL=... node scripts/preencher-gramatica-a2.mjs --dry-run
 *   NEON_DATABASE_URL=... node scripts/preencher-gramatica-a2.mjs
 */
import { readFileSync } from "node:fs";
import postgres from "postgres";
import {
  buildLessonActivities,
  buildLessonFields,
  buildLessonMaterials,
} from "../lib/gramatica-a2-builders.mjs";

const dryRun = process.argv.includes("--dry-run");
const catalog = JSON.parse(
  readFileSync(new URL("../lib/gramatica-a2-conteudo.json", import.meta.url), "utf8"),
);
const connectionString = process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
if (!connectionString?.startsWith("postgres")) {
  throw new Error("Defina NEON_DATABASE_URL ou DATABASE_URL (PostgreSQL). Nada foi alterado.");
}
const sql = postgres(connectionString, { prepare: false, max: 1, connect_timeout: 10 });

try {
  const courses = await sql`
    select id, title, level, "isFree", price from courses
    where title ilike ${"%" + catalog.courseTitleContains + "%"} and "deletedAt" is null
    order by id`;
  if (courses.length !== 1) {
    throw new Error(
      `Esperava 1 curso contendo "${catalog.courseTitleContains}", achei ${courses.length}. Nada foi alterado.`,
    );
  }
  const course = courses[0];
  const lessons = await sql`
    select l.id, l.title, l.description, l.content, l."videoUrl", l."audioUrl", l."order", m."order" as module_order
    from lessons l join modules m on m.id = l."moduleId"
    where m."courseId" = ${course.id}
    order by m."order", l."order", l.id`;
  console.log(`Curso ${course.id}: ${course.title} (${course.level}) — ${lessons.length} aulas`);
  if (lessons.length < catalog.lessons.length) {
    console.warn(
      `AVISO: curso tem ${lessons.length} aulas e o catálogo tem ${catalog.lessons.length}; ` +
        "preencho as existentes na ordem e não crio aula nova sem decisão.",
    );
  }

  const plan = catalog.lessons.slice(0, lessons.length).map((lesson, index) => {
    const row = lessons[index];
    const isEmpty =
      !row.description?.trim() && !row.content?.trim() && !row.videoUrl && !row.audioUrl;
    return { lesson, row, isEmpty };
  });
  for (const { lesson, row, isEmpty } of plan) {
    console.log(
      `Aula ${lesson.order}: banco #${row.id} "${row.title}" -> ${isEmpty ? "preencher" : "JÁ TEM CONTEÚDO, não sobrescrever"}`,
    );
  }
  if (dryRun) {
    console.log("Dry-run: nada gravado.");
    process.exit(0);
  }

  const summary = { lessonsFilled: 0, activitiesInserted: 0, materialsInserted: 0, skipped: 0 };
  await sql.begin(async (tx) => {
    for (const { lesson, row, isEmpty } of plan) {
      if (!isEmpty) {
        summary.skipped += 1;
        continue;
      }
      const fields = buildLessonFields(lesson);
      await tx`
        update lessons set
          description = ${fields.description},
          content = ${fields.content},
          "audioUrl" = ${fields.audioUrl},
          "videoUrl" = ${fields.videoUrl},
          duration = ${fields.duration},
          "reflectionPrompt" = ${fields.reflectionPrompt},
          "evidenceConfig" = ${tx.json(fields.evidenceConfig)},
          "updatedAt" = now()
        where id = ${row.id}`;
      summary.lessonsFilled += 1;

      for (const activity of buildLessonActivities(lesson)) {
        const existing = await tx`
          select id from activities
          where "courseId" = ${course.id} and metadata->>'tag' = ${activity.metadata.tag}
          limit 1`;
        if (existing.length) continue;
        await tx`
          insert into activities ("courseId", title, description, type, "esaStage", "lessonId", metadata)
          values (${course.id}, ${activity.title}, ${activity.description}, ${activity.type},
                  ${activity.esaStage}, ${row.id}, ${tx.json(activity.metadata)})`;
        summary.activitiesInserted += 1;
      }

      for (const material of buildLessonMaterials(lesson)) {
        const existing = await tx`
          select id from materials
          where "lessonId" = ${row.id} and title = ${material.title} and "deletedAt" is null
          limit 1`;
        if (existing.length) continue;
        await tx`
          insert into materials (title, description, category, level, "fileUrl", "lessonId",
                                 "isPublic", "courseId", audience, kind, phase, alt_text,
                                 downloadable, print_in_class, price)
          values (${material.title}, ${material.description}, ${material.category}, ${material.level},
                  ${material.fileUrl}, ${row.id}, false, ${course.id}, ${material.audience},
                  ${material.kind}, ${material.phase}, ${material.altText},
                  ${material.downloadable}, ${Boolean(material.printInClass)}, 0)`;
        summary.materialsInserted += 1;
      }
    }
  });
  console.log("Resumo:", JSON.stringify(summary));
} finally {
  await sql.end({ timeout: 5 });
}
