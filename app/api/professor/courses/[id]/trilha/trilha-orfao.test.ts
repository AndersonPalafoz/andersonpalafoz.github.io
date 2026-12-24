import { beforeEach, describe, expect, it, vi } from "vitest";

const txSets: Array<Record<string, unknown>> = [];

vi.mock("@/lib/admin-auth", () => ({
  requireTeacherOrAdmin: vi.fn(async () => ({ user: { id: 7, role: "professor", email: "prof@exemplo.invalid" } })),
  canManageCourse: vi.fn(async () => true),
}));
vi.mock("@/lib/course-trail-server", () => ({
  isMigration0094Applied: vi.fn(async () => true),
  MIGRATION_0094_GATE_CODE: "MIGRATION_0094_PENDING",
  MIGRATION_0094_GATE_MESSAGE: "pendente",
  loadTrailCourse: vi.fn(async () => ({
    id: 3,
    title: "Inglês A1",
    level: "A1",
    purpose: null,
    espArea: null,
    targetOutcome: null,
    syllabus: null,
    courseType: 1,
    syncModality: "none",
    isFree: true,
    price: "0",
    deletedAt: null,
  })),
  loadTrailRows: vi.fn(async () => ({
    sessions: [
      { id: 1, courseId: 3, order: 1, title: "Aula 1", scriptSteps: null },
    ],
    materials: [
      { id: 11, title: "Na sessão", sessionId: 1, phase: null, audience: null },
      { id: 12, title: "Órfão legado", sessionId: 99, phase: null, audience: null },
      { id: 13, title: "Sem sessão", sessionId: null, phase: null, audience: null },
    ],
    activities: [
      { id: 21, title: "Atividade órfã", sessionId: 99, phase: null },
    ],
    modules: [],
  })),
}));
vi.mock("@/lib/db", () => ({
  db: {
    select: vi.fn(() => {
      const chain: Record<string, unknown> = {};
      chain.from = vi.fn(() => chain);
      chain.where = vi.fn(() => chain);
      chain.limit = vi.fn(async () => [{ id: 1, courseId: 3, status: "draft", objectiveStudent: "x", version: 1 }]);
      return chain;
    }),
    transaction: vi.fn(async (callback: (tx: unknown) => Promise<void>) => {
      const tx = {
        update: vi.fn(() => ({
          set: vi.fn((values: Record<string, unknown>) => {
            txSets.push(values);
            return { where: vi.fn(async () => []) };
          }),
        })),
      };
      await callback(tx);
    }),
  },
}));

import { GET } from "./route";
import { DELETE } from "./[sessionId]/route";

beforeEach(() => {
  txSets.length = 0;
});

describe("trilha — excluir sessão não orfana itens (item 5)", () => {
  it("DELETE desvincula material/atividade (sessionId=null) e exclui a sessão na transação", async () => {
    const response = await DELETE(new Request("http://localhost", { method: "DELETE" }) as never, {
      params: Promise.resolve({ id: "3", sessionId: "1" }),
    });
    expect(response.status).toBe(200);
    expect(txSets).toHaveLength(3);
    expect(txSets[0]).toEqual({ sessionId: null });
    expect(txSets[1]).toEqual({ sessionId: null });
    expect(txSets[2].deletedAt).toBeInstanceOf(Date);
  });

  it("GET mostra órfão legado entre os sem sessão, sem duplicar o vinculado", async () => {
    const response = await GET(new Request("http://localhost") as never, {
      params: Promise.resolve({ id: "3" }),
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.unassignedMaterials.map((item: { id: number }) => item.id)).toEqual([12, 13]);
    expect(body.unassignedActivities.map((item: { id: number }) => item.id)).toEqual([21]);
    expect(body.sessions[0].materials.map((item: { id: number }) => item.id)).toEqual([11]);
  });
});
