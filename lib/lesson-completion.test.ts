import { describe, expect, it, vi } from "vitest";
import {
  courseTrackPercent,
  enrollmentSyncDecision,
  runIsolated,
  shouldRetryCompletion,
} from "./lesson-completion";

describe("conclusão intermitente: persistência manda, efeito colateral não derruba", () => {
  it("efeito colateral que lança vira pendência, não exceção", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const failed = await runIsolated("medalhas", async () => {
      throw new Error("Neon frio");
    });
    expect(failed.ok).toBe(false);
    const ok = await runIsolated("xp", async () => 10);
    expect(ok).toEqual({ ok: true, value: 10 });
    spy.mockRestore();
  });

  it("trilha de 12 aulas: percentual acompanha as concluídas", () => {
    expect(courseTrackPercent(0, 12)).toBe(0);
    expect(courseTrackPercent(1, 12)).toBe(8);
    expect(courseTrackPercent(6, 12)).toBe(50);
    expect(courseTrackPercent(12, 12)).toBe(100);
    expect(courseTrackPercent(13, 12)).toBe(100);
    expect(courseTrackPercent(1, 0)).toBe(0);
  });

  it("matrícula sincroniza percentual e só promove em 100%, sem rebaixar", () => {
    expect(enrollmentSyncDecision({ percent: 8, currentStatus: "active" })).toEqual({ progress: 8 });
    const promoted = enrollmentSyncDecision({
      percent: 100,
      currentStatus: "active",
      now: new Date("2026-12-24T08:00:00Z"),
    });
    expect(promoted.status).toBe("completed");
    expect(promoted.completedAt?.toISOString()).toBe("2026-12-24T08:00:00.000Z");
    // Desmarcar depois não rebaixa conclusão registrada; percentual cai.
    expect(enrollmentSyncDecision({ percent: 92, currentStatus: "completed" })).toEqual({ progress: 92 });
  });

  it("retry só em rede/5xx, nunca em 4xx", () => {
    expect(shouldRetryCompletion(null)).toBe(true);
    expect(shouldRetryCompletion(500)).toBe(true);
    expect(shouldRetryCompletion(503)).toBe(true);
    expect(shouldRetryCompletion(403)).toBe(false);
    expect(shouldRetryCompletion(409)).toBe(false);
  });
});
