import { describe, expect, it } from "vitest";
import { COURSE_CONTEXTS, classifyCourseContext, closedSelfEnrollmentContext, groupByCourseContext, isCourseContextId } from "./course-contexts";
import { buildTeacherPendencias, totalPendencias } from "./teacher-pendencias";

describe("course contexts", () => {
  it("covers every course type Anderson manages", () => {
    expect(COURSE_CONTEXTS.map((c) => c.id)).toEqual([
      "individual-online", "turma-online", "presencial-residencia",
      "pacote-online", "pacote-presencial", "experimental",
      "megaworks", "simal-educadores", "simal-estudantes", "profici-isf", "proemi",
    ]);
  });

  it("keeps published prices and never prices institutional contexts", () => {
    const byId = Object.fromEntries(COURSE_CONTEXTS.map((c) => [c.id, c]));
    expect(byId["individual-online"].priceLabel).toBe("R$ 75/h");
    expect(byId["presencial-residencia"].priceLabel).toBe("R$ 100/h");
    expect(byId["turma-online"].priceLabel).toBe("R$ 450/aluno/mês");
    for (const c of COURSE_CONTEXTS.filter((c) => c.context === "institucional")) {
      expect(c.priceLabel).toBeNull();
      expect(c.enrollmentOpen).toBe(false);
    }
  });

  it("classifies institutional offers before own-course formats", () => {
    expect(classifyCourseContext({ institution: "MegaWorks", offerName: "Turma 10h" }).id).toBe("megaworks");
    expect(classifyCourseContext({ institution: "SIMAL", offerName: "Educadores Track A" }).id).toBe("simal-educadores");
    expect(classifyCourseContext({ institution: "SIMAL", offerName: "Estudantes 8º ano" }).id).toBe("simal-estudantes");
    expect(classifyCourseContext({ courseTitle: "PROFICI B1 interações cotidianas" }).id).toBe("profici-isf");
    expect(classifyCourseContext({ offerName: "PROEMI monitoria" }).id).toBe("proemi");
  });

  it("classifies own formats by name and modality, without inventing packages", () => {
    expect(classifyCourseContext({ offerName: "Experimental" }).id).toBe("experimental");
    expect(classifyCourseContext({ offerName: "Pacote 8 aulas", modality: "Presencial" }).id).toBe("pacote-presencial");
    expect(classifyCourseContext({ offerName: "Turma online A2" }).id).toBe("turma-online");
    expect(classifyCourseContext({ modality: "Presencial" }).id).toBe("presencial-residencia");
    expect(classifyCourseContext({}).id).toBe("individual-online");
  });

  it("explicit context wins over the name, so renaming never changes the rule", () => {
    expect(classifyCourseContext({ explicitContextId: "turma-online", offerName: "Pacote presencial MegaWorks" }).id).toBe("turma-online");
    expect(classifyCourseContext({ explicitContextId: "megaworks", offerName: "Turma online" }).id).toBe("megaworks");
    expect(classifyCourseContext({ explicitContextId: "invalido", offerName: "Turma online" }).id).toBe("turma-online");
    expect(isCourseContextId("pacote-online")).toBe(true);
    expect(isCourseContextId("pacote")).toBe(false);
  });

  it("closed enrollment contexts block self-enrollment regardless of format", () => {
    expect(closedSelfEnrollmentContext({ explicitContextId: "simal-estudantes", offerName: "Turma online" })?.id).toBe("simal-estudantes");
    expect(closedSelfEnrollmentContext({ institution: "MegaWorks" })?.enrollmentOpen).toBe(false);
    expect(closedSelfEnrollmentContext({ explicitContextId: "turma-online", institution: "MegaWorks" })).toBeNull();
    expect(closedSelfEnrollmentContext({ offerName: "Individual online" })).toBeNull();
  });

  it("groups a student enrolled in several contexts without duplicating taxonomy order", () => {
    const groups = groupByCourseContext(
      [{ institution: "MegaWorks" }, { offerName: "Turma online" }, { institution: "MegaWorks" }],
      (item) => item,
    );
    expect(groups.map((g) => [g.context.id, g.items.length])).toEqual([
      ["turma-online", 1],
      ["megaworks", 2],
    ]);
  });
});

describe("teacher pendencias", () => {
  it("only lists what needs action, with resolution links", () => {
    const pendencias = buildTeacherPendencias({
      pendingStudentRequests: 2,
      speakingAwaitingFeedback: 0,
      tasksAwaitingFeedback: 3,
      certificatesAwaitingIssue: 1,
    });
    expect(pendencias.map((p) => p.id)).toEqual(["solicitacoes", "tarefas", "certificados"]);
    expect(totalPendencias(pendencias)).toBe(6);
    expect(pendencias.every((p) => p.href.startsWith("/professor/"))).toBe(true);
  });

  it("is empty when nothing awaits the teacher", () => {
    expect(buildTeacherPendencias({
      pendingStudentRequests: 0, speakingAwaitingFeedback: 0,
      tasksAwaitingFeedback: 0, certificatesAwaitingIssue: 0,
    })).toEqual([]);
  });
});
