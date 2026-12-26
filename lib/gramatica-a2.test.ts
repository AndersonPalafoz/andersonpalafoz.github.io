import { describe, expect, it } from "vitest";
import catalog from "@/lib/gramatica-a2-conteudo.json";
import {
  buildLessonActivities,
  buildLessonFields,
  buildLessonMaterials,
  classifyGramaticaLesson,
  lessonMediaPaths,
} from "@/lib/gramatica-a2-builders.mjs";
import { assessLessonContent } from "@/lib/lesson-content";
import { esaChecklist } from "@/lib/esa";
import { parseListeningTask, sanitizeListeningTaskForStudent } from "@/lib/listening-task";
import { parseReadingMetadata, sanitizeReadingForStudent } from "@/lib/reading";
import registry from "@/lib/gramatica-a2-registro-midia.json";
import { isBucketNotFoundError, parseCourseMediaRef } from "@/lib/course-media-storage";

describe("Gramática Prática A2 — 12 aulas preenchidas", () => {
  it("catálogo tem 12 aulas na ordem, com ESA completo em cada uma", () => {
    expect(catalog.lessons).toHaveLength(12);
    catalog.lessons.forEach((lesson, index) => {
      expect(lesson.order).toBe(index + 1);
      const activities = buildLessonActivities(lesson);
      expect(activities).toHaveLength(6);
      expect(esaChecklist(activities).complete).toBe(true);
      const types = activities.map((a: { type: string }) => a.type);
      expect(types).toContain("listening");
      expect(types).toContain("speaking");
      expect(types).toContain("writing");
    });
  });

  it("nenhuma aula é casca: vídeo, áudio, texto, atividades e materiais", () => {
    for (const lesson of catalog.lessons) {
      const fields = buildLessonFields(lesson);
      const result = assessLessonContent({
        title: lesson.titleSuggested,
        description: fields.description,
        content: fields.content,
        videoUrl: fields.videoUrl,
        audioUrl: fields.audioUrl,
        activities: buildLessonActivities(lesson),
        materialCount: buildLessonMaterials(lesson).length,
      });
      expect(result.isEmpty).toBe(false);
      expect(result.missing).toEqual([]);
      expect(fields.evidenceConfig.required).toBe(false);
    }
  });

  it("listening e reading válidos, gabarito fora da versão do aluno", () => {
    for (const lesson of catalog.lessons) {
      const activities = buildLessonActivities(lesson);
      const listening = activities.find((a: { type: string }) => a.type === "listening");
      const task = parseListeningTask(listening!.metadata);
      expect(task.questions).toHaveLength(3);
      expect(task.transcript).toContain("Ana:");
      const studentTask = sanitizeListeningTaskForStudent(listening!.metadata, {
        exposeTtsText: false,
      });
      expect(JSON.stringify(studentTask)).not.toContain("correctIndex");

      const readingActivity = activities.find(
        (a: { metadata: { skill?: string } }) => a.metadata.skill === "reading",
      );
      const reading = parseReadingMetadata(readingActivity!.metadata);
      expect(reading?.questions).toHaveLength(3);
      expect(JSON.stringify(sanitizeReadingForStudent(reading!))).not.toContain('"answer"');
    }
  });

  it("prática de gramática não carrega gabarito; gabarito é só do professor e fora de public/", () => {
    for (const lesson of catalog.lessons) {
      const grammar = buildLessonActivities(lesson).find(
        (a: { metadata: { skill?: string } }) => a.metadata.skill === "grammar",
      );
      const payload = JSON.stringify(grammar);
      for (const item of lesson.grammarPractice) {
        expect(payload).not.toContain(item.explanation);
      }
      const materials = buildLessonMaterials(lesson);
      const answerKey = materials.find((m: { kind: string }) => m.kind === "gabarito");
      expect(answerKey!.audience).toBe("professor");
      expect(answerKey!.fileUrl).toContain("supabase:course-media/gramatica-a2/gabaritos/");
      expect(answerKey!.fileUrl).not.toContain("http");
      const studentMaterials = materials.filter(
        (m: { audience: string }) => m.audience === "aluno",
      );
      expect(studentMaterials).toHaveLength(2);
      expect(studentMaterials.every((m: { altText?: string }) => Boolean(m.altText))).toBe(true);
    }
  });

  it("mídia própria registrada: 60 itens, licença/porquê/alt, bytes+sha256", () => {
    expect(registry).toHaveLength(60);
    const paths = new Set<string>();
    for (const item of registry) {
      expect(item.licenca).toContain("obra própria");
      expect(item.porque.length).toBeGreaterThan(10);
      expect(item.bytes).toBeGreaterThan(0);
      expect(item.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(item.objectPath.startsWith("gramatica-a2/")).toBe(true);
      expect(paths.has(item.objectPath)).toBe(false);
      paths.add(item.objectPath);
    }
    const byType = (tipo: string) => registry.filter((i) => i.tipo === tipo);
    expect(byType("audio")).toHaveLength(12);
    expect(byType("video")).toHaveLength(12);
    expect(byType("imagem")).toHaveLength(12);
    expect(byType("ficha-aluno")).toHaveLength(12);
    expect(byType("gabarito-professor")).toHaveLength(12);
    for (const item of byType("gabarito-professor")) {
      expect(item.objectPath).toContain("/gabaritos/");
    }
  });

  it("referências de mídia são do bucket privado e casam com o registro", () => {
    const registered = new Set(registry.map((i) => i.objectPath));
    for (const lesson of catalog.lessons) {
      const media = lessonMediaPaths(lesson);
      for (const ref of [media.audioUrl, media.videoUrl, media.imageUrl, media.worksheetUrl, media.answerKeyUrl]) {
        const objectPath = parseCourseMediaRef(ref);
        expect(objectPath).not.toBeNull();
        expect(registered.has(objectPath!)).toBe(true);
      }
    }
  });

  it("parser de referência bloqueia fuga de pasta e origem estranha", () => {
    expect(parseCourseMediaRef("supabase:course-media/../lib/db.ts")).toBeNull();
    expect(parseCourseMediaRef("supabase:course-media/gramatica-a2/audio/aula-01.exe")).toBeNull();
    expect(parseCourseMediaRef("supabase:outro-bucket/gramatica-a2/audio/aula-01.mp3")).toBeNull();
    expect(parseCourseMediaRef("https://example.com/x.pdf")).toBeNull();
    expect(parseCourseMediaRef("/midia/gramatica-a2/audio/aula-01.mp3")).toBeNull();
    expect(parseCourseMediaRef(null)).toBeNull();
  });

  it("classifica aula rasa x completa para completar sem recriar (26/12/2026)", () => {
    const lesson = catalog.lessons[0];
    const fields = buildLessonFields(lesson);
    const tags = new Set(buildLessonActivities(lesson).map((a: { metadata: { tag: string } }) => a.metadata.tag));
    const titles = new Set(buildLessonMaterials(lesson).map((m: { title: string }) => m.title));
    const shallowRow = {
      title: "Aula 1: Warm-ups Dinâmicos",
      description: "Etapa Engage.",
      content: "Nesta aula, você vai explorar o aquecimento.",
      videoUrl: "https://example.com/embed",
      audioUrl: null,
    };
    expect(classifyGramaticaLesson(shallowRow, lesson, new Set(), new Set())).toBe("shallow");
    expect(
      classifyGramaticaLesson(
        { title: null, description: null, content: null, videoUrl: null, audioUrl: null },
        lesson,
        new Set(),
        new Set(),
      ),
    ).toBe("empty");
    expect(classifyGramaticaLesson(null, lesson, tags, titles)).toBe("missing");
    const completeRow = {
      title: lesson.titleSuggested,
      description: fields.description,
      content: fields.content,
      videoUrl: fields.videoUrl,
      audioUrl: fields.audioUrl,
    };
    expect(classifyGramaticaLesson(completeRow, lesson, tags, titles)).toBe("complete");
    // Campos do pacote sem atividades/materiais ainda não é completa.
    expect(classifyGramaticaLesson(completeRow, lesson, new Set(), new Set())).toBe("shallow");
  });

  it("bucket inexistente é reconhecido mesmo sem status 404 (produção 25/12/2026)", () => {
    expect(isBucketNotFoundError({ status: 404, message: "not found" })).toBe(true);
    expect(isBucketNotFoundError({ status: 400, message: "Bucket not found" })).toBe(true);
    expect(isBucketNotFoundError({ message: "Bucket not found" })).toBe(true);
    expect(isBucketNotFoundError({ status: 403, message: "permission denied" })).toBe(false);
    expect(isBucketNotFoundError(null)).toBe(false);
    expect(isBucketNotFoundError(undefined)).toBe(false);
  });
});
