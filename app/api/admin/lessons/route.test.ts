import { beforeEach, describe, expect, it, vi } from "vitest";

// Correções 24/12/2026: criar aula valida curso (inexistente/lixeira =
// 404), módulo explícito de outro curso = 400 (não vira módulo novo) e
// order/duration precisam ser inteiros sãos quando informados.
const coursesFindFirst = vi.fn();
const modulesFindFirst = vi.fn();
const modulesFindMany = vi.fn();
const lessonsFindMany = vi.fn();
const insertValues = vi.fn();

vi.mock("@/lib/admin-auth", () => ({
  requireAdmin: vi.fn(async () => ({ user: { id: 1, email: "admin@exemplo.invalid" } })),
}));
vi.mock("@/lib/db", () => ({
  db: {
    query: {
      courses: { findFirst: (...args: unknown[]) => coursesFindFirst(...args) },
      modules: {
        findFirst: (...args: unknown[]) => modulesFindFirst(...args),
        findMany: (...args: unknown[]) => modulesFindMany(...args),
      },
      lessons: { findMany: (...args: unknown[]) => lessonsFindMany(...args) },
    },
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        insertValues(values);
        return { returning: async () => [{ id: 10, ...values }] };
      },
    }),
  },
}));

import { POST } from "./route";

const post = (body: unknown) =>
  new Request("http://localhost/api/admin/lessons", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as never;

beforeEach(() => {
  coursesFindFirst.mockReset().mockResolvedValue({ id: 3 });
  modulesFindFirst.mockReset().mockResolvedValue({ id: 7, courseId: 3, title: "Módulo 1" });
  modulesFindMany.mockReset().mockResolvedValue([{ id: 7, courseId: 3 }]);
  lessonsFindMany.mockReset().mockResolvedValue([]);
  insertValues.mockReset();
});

describe("POST /api/admin/lessons — validações de criação", () => {
  it("curso inexistente ou na lixeira responde 404 e não cria nada", async () => {
    coursesFindFirst.mockResolvedValue(undefined);
    const response = await POST(post({ courseId: 999, title: "Aula", moduleTitle: "Módulo 1" }));
    expect(response.status).toBe(404);
    expect(insertValues).not.toHaveBeenCalled();
  });

  it("módulo explícito de outro curso responde 400 e não vira módulo novo", async () => {
    modulesFindFirst.mockResolvedValue(undefined);
    const response = await POST(post({ courseId: 3, moduleId: 42, moduleTitle: "Módulo alheio", title: "Aula" }));
    expect(response.status).toBe(400);
    expect(insertValues).not.toHaveBeenCalled();
  });

  it("order/duration inválidos são recusados (400)", async () => {
    for (const body of [
      { courseId: 3, title: "Aula", order: 0 },
      { courseId: 3, title: "Aula", order: -2 },
      { courseId: 3, title: "Aula", order: 1.5 },
      { courseId: 3, title: "Aula", order: "abc" },
      { courseId: 3, title: "Aula", duration: 0 },
      { courseId: 3, title: "Aula", duration: -15 },
      { courseId: 3, title: "Aula", duration: 999999 },
      { courseId: 3, title: "Aula", duration: "abc" },
    ]) {
      const response = await POST(post(body));
      expect(response.status).toBe(400);
    }
    expect(insertValues).not.toHaveBeenCalled();
  });

  it("criação válida no módulo do curso continua funcionando (201)", async () => {
    const response = await POST(post({ courseId: 3, moduleId: 7, title: "Aula 1", duration: 30, order: 2 }));
    expect(response.status).toBe(201);
    const lesson = insertValues.mock.calls[insertValues.mock.calls.length - 1]?.[0] as Record<string, unknown>;
    expect(lesson.moduleId).toBe(7);
    expect(lesson.duration).toBe(30);
    expect(lesson.order).toBe(2);
  });

  it("sem moduleId, título de módulo novo ainda cria o módulo (fluxo do formulário)", async () => {
    modulesFindFirst.mockResolvedValue(undefined);
    const response = await POST(post({ courseId: 3, moduleTitle: "Módulo novo", title: "Aula 1" }));
    expect(response.status).toBe(201);
    expect(insertValues).toHaveBeenCalled();
  });
});
