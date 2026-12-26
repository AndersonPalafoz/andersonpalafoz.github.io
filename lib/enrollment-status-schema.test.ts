import { beforeEach, describe, expect, it, vi } from "vitest";

// Regressão 26/12/2026: produção sem 'cancelled' no enum
// enrollment_status (migração 0013 não aplicada) — desvincular matrícula
// falhava com 22P02 e a exclusão do curso de teste seguia bloqueada.
const execute = vi.fn();

vi.mock("@/lib/db", () => ({
  db: { execute: (...args: unknown[]) => execute(...args) },
}));

beforeEach(() => {
  execute.mockReset().mockResolvedValue(undefined);
  vi.resetModules();
});

describe("ensureEnrollmentCancelledStatus", () => {
  it("adiciona 'cancelled' ao enum de forma idempotente, uma vez por processo", async () => {
    const { ensureEnrollmentCancelledStatus } = await import("./enrollment-status-schema");
    await expect(ensureEnrollmentCancelledStatus()).resolves.toBe(true);
    await expect(ensureEnrollmentCancelledStatus()).resolves.toBe(true);
    expect(execute).toHaveBeenCalledTimes(1);
    const query = execute.mock.calls[0][0] as { queryChunks?: unknown[] };
    expect(JSON.stringify(query)).toContain("ADD VALUE IF NOT EXISTS 'cancelled'");
    expect(JSON.stringify(query)).toContain("enrollment_status");
  });

  it("falha do DDL não trava: retorna false e tenta de novo na próxima chamada", async () => {
    execute.mockRejectedValueOnce(new Error("sem permissão"));
    const { ensureEnrollmentCancelledStatus } = await import("./enrollment-status-schema");
    await expect(ensureEnrollmentCancelledStatus()).resolves.toBe(false);
    await expect(ensureEnrollmentCancelledStatus()).resolves.toBe(true);
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
