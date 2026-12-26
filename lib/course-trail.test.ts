import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  lessonTrailProjection,
  parseTrailSessionPayload,
  studentTrailProjection,
  studentTrailProjectionWithLessons,
  teacherTrailProjection,
  validateReorder,
  type TrailActivityRow,
  type TrailLessonRow,
  type TrailMaterialRow,
  type TrailSessionRow,
} from "./course-trail";

const session = (overrides: Partial<TrailSessionRow> = {}): TrailSessionRow => ({
  id: 1,
  courseId: 10,
  moduleId: null,
  lessonId: null,
  order: 1,
  title: "Sessão 1",
  objectiveStudent: "apresentar-se",
  objectiveTeacher: "present simple",
  content: "conteúdo",
  assessment: "rubrica interna",
  scriptSteps: [{ title: "Aquecimento", minutes: 5, instruction: "perguntar" }],
  planB: "se faltar internet",
  durationMinutes: 60,
  status: "ready",
  version: 1,
  ...overrides,
});

const material = (overrides: Partial<TrailMaterialRow> = {}): TrailMaterialRow => ({
  id: 100,
  title: "Worksheet",
  description: null,
  category: "Worksheets",
  level: "A1",
  fileUrl: "https://example.com/worksheet.pdf",
  sessionId: 1,
  phase: "antes",
  audience: "aluno",
  kind: "worksheet",
  version: 1,
  printInClass: false,
  downloadable: true,
  altText: null,
  ...overrides,
});

const activity = (overrides: Partial<TrailActivityRow> = {}): TrailActivityRow => ({
  id: 200,
  title: "Speaking",
  description: null,
  type: "speaking",
  dueDate: null,
  sessionId: 1,
  phase: "depois",
  required: true,
  graded: false,
  ...overrides,
});

const lesson = (overrides: Partial<TrailLessonRow> = {}): TrailLessonRow => ({
  id: 1,
  moduleId: 10,
  moduleTitle: "Módulo 1",
  moduleOrder: 1,
  title: "Aula 1",
  description: "objetivo da aula",
  duration: 60,
  order: 1,
  ...overrides,
});

describe("parseTrailSessionPayload", () => {
  it("aceita molde vazio em rascunho e aponta lacunas", () => {
    const parsed = parseTrailSessionPayload({ title: "Sessão nova" });
    expect("error" in parsed).toBe(false);
    if (!("error" in parsed)) {
      expect(parsed.data.status).toBe("draft");
      expect(parsed.gaps).toContain("objetivo do aluno");
      expect(parsed.gaps).toContain("roteiro passo a passo");
    }
  });

  it("sessão pronta exige objetivo do aluno", () => {
    const parsed = parseTrailSessionPayload({ title: "Sessão", status: "ready" });
    expect("error" in parsed && parsed.error).toContain("objetivo do aluno");
  });

  it("recusa roteiro sem título e duração inválida", () => {
    expect("error" in parseTrailSessionPayload({ title: "S", scriptSteps: [{ minutes: 5 }] })).toBe(true);
    expect("error" in parseTrailSessionPayload({ title: "S", durationMinutes: 0 })).toBe(true);
  });

  it("edição parcial não exige título", () => {
    const parsed = parseTrailSessionPayload({ status: "draft" }, { partial: true });
    expect("error" in parsed).toBe(false);
  });
});

describe("studentTrailProjection — gabarito nunca vaza", () => {
  it("só sessão pronta, só material do aluno, sem campo do professor", () => {
    const projection = studentTrailProjection(
      [session(), session({ id: 2, order: 2, title: "Rascunho", status: "draft" })],
      [
        material(),
        material({ id: 101, title: "Gabarito", audience: "professor", kind: "gabarito" }),
        // Gabarito sem audiência marcada continua do professor.
        material({ id: 102, title: "Gabarito sem audiência", audience: null, kind: "gabarito" }),
        material({ id: 103, title: "Slides do professor", audience: "aluno", kind: "slides_professor" }),
      ],
      [activity()],
    );
    expect(projection).toHaveLength(1);
    const serialized = JSON.stringify(projection);
    expect(serialized).not.toContain("Gabarito");
    expect(serialized).not.toContain("objectiveTeacher");
    expect(serialized).not.toContain("scriptSteps");
    expect(serialized).not.toContain("planB");
    expect(serialized).not.toContain("audience");
    expect(projection[0]?.materials).toHaveLength(1);
    expect(projection[0]?.activities).toHaveLength(1);
  });

  it("material não baixável perde a URL no payload do aluno", () => {
    const projection = studentTrailProjection(
      [session()],
      [material({ downloadable: false })],
      [],
    );
    expect(projection[0]?.materials?.[0]?.fileUrl).toBeNull();
    expect(projection[0]?.materials?.[0]?.downloadPath).toBeNull();
  });

  it("material baixável não entrega fileUrl crua: só o caminho do download (M4)", () => {
    const projection = studentTrailProjection([session()], [material()], []);
    const projected = projection[0]?.materials?.[0];
    expect(projected?.fileUrl).toBeNull();
    expect(projected?.downloadPath).toBe("/api/materials/100/download");
    expect(JSON.stringify(projection)).not.toContain("example.com");
    // Sem arquivo vinculado não há caminho de download.
    const semArquivo = studentTrailProjection(
      [session()],
      [material({ fileUrl: null })],
      [],
    );
    expect(semArquivo[0]?.materials?.[0]?.downloadPath).toBeNull();
  });
});

describe("lessonTrailProjection — reserva pelas aulas reais", () => {
  const twelveLessons = () =>
    Array.from({ length: 12 }, (_, index) =>
      lesson({
        id: index + 1,
        moduleId: index < 6 ? 10 : 20,
        moduleTitle: index < 6 ? "Módulo 1" : "Módulo 2",
        moduleOrder: index < 6 ? 1 : 2,
        title: `Aula ${index + 1}`,
        order: (index % 6) + 1,
      }),
    ).reverse();

  it("monta as 12 aulas em ordem módulo → aula, com título do módulo", () => {
    const projection = lessonTrailProjection(twelveLessons(), [], []);
    expect(projection).toHaveLength(12);
    expect(projection.map((item) => item.title)).toEqual(
      Array.from({ length: 12 }, (_, index) => `Aula ${index + 1}`),
    );
    expect(projection.map((item) => item.order)).toEqual(
      Array.from({ length: 12 }, (_, index) => index + 1),
    );
    expect(projection[0]?.moduleTitle).toBe("Módulo 1");
    expect(projection[11]?.moduleTitle).toBe("Módulo 2");
    expect(projection[0]?.objectiveStudent).toBe("objetivo da aula");
    expect(projection[0]?.durationMinutes).toBe(60);
  });

  it("gabarito não vaza e material baixável não entrega URL crua", () => {
    const projection = lessonTrailProjection(
      [lesson()],
      [
        material({ id: 100, sessionId: null, lessonId: 1 }),
        material({
          id: 101,
          title: "Gabarito",
          sessionId: null,
          lessonId: 1,
          audience: "professor",
          kind: "gabarito",
        }),
        material({ id: 102, title: "De outra aula", sessionId: null, lessonId: 99 }),
      ],
      [
        activity({ id: 200, sessionId: null, lessonId: 1 }),
        activity({ id: 201, title: "Legada", sessionId: null, metadata: { lessonId: 1 } }),
        activity({ id: 202, title: "De outra aula", sessionId: null, metadata: { lessonId: 99 } }),
      ],
    );
    const serialized = JSON.stringify(projection);
    expect(serialized).not.toContain("Gabarito");
    expect(serialized).not.toContain("example.com");
    expect(serialized).not.toContain("metadata");
    expect(projection[0]?.materials).toHaveLength(1);
    expect(projection[0]?.materials?.[0]?.fileUrl).toBeNull();
    expect(projection[0]?.materials?.[0]?.downloadPath).toBe("/api/materials/100/download");
    expect(projection[0]?.activities?.map((item) => item.title)).toEqual(["Speaking", "Legada"]);
  });

  it("sessão pronta tem prioridade sobre a reserva; sem nada, vazio", () => {
    const withReady = studentTrailProjectionWithLessons(
      [session()],
      twelveLessons(),
      [material()],
      [],
    );
    expect(withReady.source).toBe("sessions");
    expect(withReady.sessions).toHaveLength(1);

    const draftOnly = studentTrailProjectionWithLessons(
      [session({ status: "draft" })],
      twelveLessons(),
      [],
      [],
    );
    expect(draftOnly.source).toBe("lessons");
    expect(draftOnly.sessions).toHaveLength(12);

    const empty = studentTrailProjectionWithLessons([], [], [], []);
    expect(empty).toEqual({ source: "empty", sessions: [] });
  });
});

describe("teacherTrailProjection", () => {
  it("agrupa camadas, soma roteiro e lista lacunas", () => {
    const projection = teacherTrailProjection(
      [session({ objectiveTeacher: null })],
      [material({ audience: "professor", kind: "gabarito", title: "Gabarito" })],
      [activity()],
    );
    expect(projection[0]?.scriptTotalMinutes).toBe(5);
    expect(projection[0]?.gaps).toContain("objetivo do professor");
    expect(projection[0]?.materials[0]?.audience).toBe("professor");
    expect(projection[0]?.activities).toHaveLength(1);
  });
});

describe("validateReorder", () => {
  it("aceita permutação completa e recusa repetição/omissão", () => {
    expect(validateReorder([1, 2, 3], [3, 1, 2])).toEqual([3, 1, 2]);
    expect(validateReorder([1, 2, 3], [1, 1, 2])).toBeNull();
    expect(validateReorder([1, 2, 3], [1, 2])).toBeNull();
    expect(validateReorder([1, 2, 3], [1, 2, 99])).toBeNull();
  });
});

describe("contrato das rotas da trilha (gate + permissão no servidor)", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  it("rotas novas conferem a migração 0094 antes de responder dado", () => {
    for (const path of [
      "app/api/professor/courses/[id]/trilha/route.ts",
      "app/api/professor/courses/[id]/trilha/[sessionId]/route.ts",
      "app/api/professor/courses/[id]/trilha/reorder/route.ts",
      "app/api/courses/[id]/trilha/route.ts",
    ]) {
      const source = read(path);
      expect(source, path).toContain("isMigration0094Applied");
      expect(source, path).toContain("MIGRATION_0094_GATE_CODE");
      expect(source, path).toContain("503");
    }
  });

  it("editor do professor exige canManageCourse; aluno usa projeção sanitizada", () => {
    expect(read("app/api/professor/courses/[id]/trilha/route.ts")).toContain("canManageCourse");
    const student = read("app/api/courses/[id]/trilha/route.ts");
    expect(student).toContain("studentTrailProjectionWithLessons");
    expect(student).toContain("rows.lessons");
    expect(student).toContain("source: trail.source");
    expect(student).toContain("resolveTrailActor");
    expect(student).not.toContain("teacherTrailProjection");
  });

  it("classificação de finalidade é só da administração (D14)", () => {
    const source = read("app/api/admin/courses/route.ts");
    expect(source).toContain("delete courseData.purpose");
    expect(source).toContain("validateCoursePurposeFields");
  });

  it("material do professor é negado ao aluno no acesso e na listagem", () => {
    const source = read("lib/material-access.ts");
    expect(source).toContain("isTeacherMaterial");
    expect(source).toContain("TEACHER_ONLY_KINDS");
    expect(read("app/api/stripe/checkout/route.ts")).toContain('effectiveAudience(material) === "professor"');
  });
});
