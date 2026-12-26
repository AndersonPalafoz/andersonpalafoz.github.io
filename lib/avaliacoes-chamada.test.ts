import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  assessmentDescriptionHasContent,
  attendancePresentFlag,
  parseActivityPayload,
  parseAttendanceRecords,
  parseSessionFields,
} from "@/lib/avaliacoes-chamada";

describe("avaliações: validação de criar/editar", () => {
  it("aceita tipos reais, inclusive listening e writing", () => {
    for (const type of ["quiz", "exercise", "assignment", "speaking", "listening", "writing"]) {
      const parsed = parseActivityPayload({ courseId: 3, title: " Prova ", description: "<p>Answer.</p>", type });
      expect(parsed.ok).toBe(true);
      if (parsed.ok) expect(parsed.value.title).toBe("Prova");
    }
  });

  it("rejeita tipo inválido, curso inválido e prazo inválido sem virar 500", () => {
    expect(parseActivityPayload({ courseId: 3, title: "Q", description: "<p>x</p>", type: "prova" }).ok).toBe(false);
    expect(parseActivityPayload({ courseId: 0, title: "Q", description: "<p>x</p>", type: "quiz" }).ok).toBe(false);
    expect(parseActivityPayload({ courseId: 3, title: "Q", description: "<p>x</p>", type: "quiz", dueDate: "amanha" }).ok).toBe(false);
    expect(parseActivityPayload({ courseId: 3, title: "x".repeat(256), description: "<p>x</p>", type: "quiz" }).ok).toBe(false);
  });

  it("enunciado só com imagem é válido; vazio e só tags não são", () => {
    expect(assessmentDescriptionHasContent('<p><img src="https://x/y.png" alt="q"></p>')).toBe(true);
    expect(assessmentDescriptionHasContent("<p>  </p>")).toBe(false);
    expect(assessmentDescriptionHasContent("<p>&nbsp;</p>")).toBe(false);
    expect(parseActivityPayload({ courseId: 3, title: "Q", description: '<img src="/a.png">', type: "quiz", dueDate: null }).ok).toBe(true);
  });

  it("prazo vazio vira null (limpar prazo ao editar)", () => {
    const parsed = parseActivityPayload({ courseId: 3, title: "Q", description: "<p>x</p>", type: "quiz", dueDate: "" });
    expect(parsed.ok && parsed.value.dueDate).toBeNull();
  });
});

describe("chamada/presença: validação", () => {
  it("present deriva do status: ausente e justificado não são presentes", () => {
    expect(attendancePresentFlag("present")).toBe(true);
    expect(attendancePresentFlag("absent")).toBe(false);
    expect(attendancePresentFlag("justified")).toBe(false);
    expect(attendancePresentFlag("late")).toBe(true);
  });

  it("rejeita aluno duplicado, status inválido e lote acima do teto", () => {
    expect(parseAttendanceRecords([{ studentId: 1, status: "present" }, { studentId: 1, status: "absent" }], 200).ok).toBe(false);
    expect(parseAttendanceRecords([{ studentId: 1, status: "late" }], 200).ok).toBe(true);
    expect(parseAttendanceRecords([{ studentId: 1, status: "tarde" }], 200).ok).toBe(false);
    expect(parseAttendanceRecords([{ studentId: 1, status: "present" }, { studentId: 2, status: "absent" }], 1).ok).toBe(false);
    const ok = parseAttendanceRecords([{ studentId: 1, status: "absent", notes: "  atestado " }], 200);
    expect(ok.ok && ok.value[0]).toEqual({ studentId: 1, status: "absent", notes: "atestado" });
  });

  it("sessão valida data, duração, modalidade e status", () => {
    expect(parseSessionFields({ title: "Aula 1", scheduledAt: "2026-12-24T19:00:00Z", durationMinutes: 90 }).ok).toBe(true);
    expect(parseSessionFields({ title: "Aula 1", scheduledAt: "nunca" }).ok).toBe(false);
    expect(parseSessionFields({ title: "Aula 1", scheduledAt: "2026-12-24T19:00:00Z", durationMinutes: 0 }).ok).toBe(false);
    expect(parseSessionFields({ title: "Aula 1", scheduledAt: "2026-12-24T19:00:00Z", modality: "online" }).ok).toBe(false);
    expect(parseSessionFields({ title: "Aula 1", scheduledAt: "2026-12-24T19:00:00Z", status: "done" }).ok).toBe(false);
  });
});

describe("guardas de rota e tela", () => {
  const activitiesRoute = readFileSync(new URL("../app/api/admin/activities/route.ts", import.meta.url), "utf8");
  const attendanceRoute = readFileSync(new URL("../app/api/admin/attendance/route.ts", import.meta.url), "utf8");
  const sessionsRoute = readFileSync(new URL("../app/api/admin/sessions/route.ts", import.meta.url), "utf8");
  const avaliacoesPage = readFileSync(new URL("../app/admin/avaliacoes/page.tsx", import.meta.url), "utf8");
  const chamadaPage = readFileSync(new URL("../app/admin/chamada/page.tsx", import.meta.url), "utf8");

  it("avaliações têm PATCH, curso conferido e exclusão bloqueada com entrega", () => {
    expect(activitiesRoute).toContain("export async function PATCH");
    expect(activitiesRoute).toContain("validateCourseAndLesson");
    expect(activitiesRoute).toContain("userActivityProgress");
    expect(activitiesRoute).toContain("status: 409");
    expect(avaliacoesPage).toContain('method: editingId ? "PATCH" : "POST"');
    expect(avaliacoesPage).toContain("Excluir esta avaliação?");
  });

  it("chamada do professor carrega as próprias turmas e lote confere existência", () => {
    expect(attendanceRoute).toContain("getManagedOfferIds");
    expect(attendanceRoute).toContain("existingKeys");
    expect(attendanceRoute).toContain("db.transaction");
    expect(attendanceRoute).toContain("encodeAttendanceForStorage");
    expect(sessionsRoute).toContain("parseAttendanceRecords");
    expect(sessionsRoute).toContain("db.transaction");
    expect(chamadaPage).toContain("saveRecord");
    expect(chamadaPage).toContain("Excluir este registro de presença?");
  });
});
