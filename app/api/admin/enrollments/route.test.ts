import { beforeEach, describe, expect, it, vi } from "vitest";

// Correções 24/12/2026: aluno recusado não é matriculado e
// desvincular/reativar preserva o progresso (o modal promete manter o
// histórico; antes progress/completedAt eram zerados).
const usersFindFirst = vi.fn();
const coursesFindFirst = vi.fn();
const enrollmentsFindFirst = vi.fn();
const updateSet = vi.fn();
const insertValues = vi.fn();
const selectRows = vi.fn();

vi.mock("@/lib/admin-auth", () => ({
  requireSuperAdmin: vi.fn(async () => ({ user: { email: "admin@exemplo.invalid" } })),
}));
vi.mock("@/lib/admin-audit", () => ({
  ADMIN_AUDIT_ACTIONS: { CREATE: "create", RESTORE: "restore", SOFT_DELETE: "soft_delete" },
  logAdminActivity: vi.fn(async () => undefined),
}));
vi.mock("@/lib/enrollment-sync", () => ({ mirrorOfferStudentStatus: vi.fn(async () => undefined) }));
vi.mock("@/lib/enrollment-status-schema", () => ({
  ensureEnrollmentCancelledStatus: vi.fn(async () => true),
}));
vi.mock("@/lib/db", () => ({
  db: {
    query: {
      users: { findFirst: (...args: unknown[]) => usersFindFirst(...args) },
      courses: { findFirst: (...args: unknown[]) => coursesFindFirst(...args) },
      enrollments: { findFirst: (...args: unknown[]) => enrollmentsFindFirst(...args) },
    },
    transaction: async (callback: (tx: unknown) => Promise<unknown>) =>
      callback({
        update: () => ({
          set: (values: unknown) => {
            updateSet(values);
            return { where: () => ({ returning: async () => [{ id: 5, status: "active", progress: 70 }] }) };
          },
        }),
        insert: () => ({
          values: (values: unknown) => {
            insertValues(values);
            return { returning: async () => [{ id: 6, status: "active", progress: 0 }] };
          },
        }),
      }),
    select: () => ({
      from: () => ({
        innerJoin: () => ({
          innerJoin: () => ({ where: () => ({ limit: async () => selectRows() }) }),
        }),
      }),
    }),
  },
}));

import { DELETE, POST } from "./route";

const post = (body: unknown) =>
  new Request("http://localhost/api/admin/enrollments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const del = (body: unknown) =>
  new Request("http://localhost/api/admin/enrollments", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  usersFindFirst.mockReset().mockResolvedValue({ id: 2, role: "user", name: "Aluna", email: "a@exemplo.invalid", approvalStatus: "approved" });
  coursesFindFirst.mockReset().mockResolvedValue({ id: 3, title: "Inglês A1" });
  enrollmentsFindFirst.mockReset().mockResolvedValue(undefined);
  updateSet.mockReset();
  insertValues.mockReset();
  selectRows.mockReset().mockReturnValue([
    {
      enrollment: { id: 5, userId: 2, courseId: 3, status: "active", progress: 70 },
      student: { id: 2, name: "Aluna", email: "a@exemplo.invalid", approvalStatus: "approved" },
      course: { id: 3, title: "Inglês A1", level: "A1" },
    },
  ]);
});

describe("POST /api/admin/enrollments — aluno recusado e progresso", () => {
  it("aluno recusado é bloqueado (403) e nada é gravado", async () => {
    usersFindFirst.mockResolvedValue({ id: 2, role: "user", name: "Aluna", email: "a@exemplo.invalid", approvalStatus: "rejected" });
    const response = await POST(post({ userId: 2, courseId: 3 }));
    expect(response.status).toBe(403);
    expect(insertValues).not.toHaveBeenCalled();
    expect(updateSet).not.toHaveBeenCalled();
  });

  it("reativar matrícula desvinculada preserva progresso/conclusão", async () => {
    enrollmentsFindFirst.mockResolvedValue({ id: 5, status: "cancelled", progress: 70, completedAt: null });
    const response = await POST(post({ userId: 2, courseId: 3 }));
    expect(response.status).toBe(200);
    const values = updateSet.mock.calls[0][0] as Record<string, unknown>;
    expect(values.status).toBe("active");
    expect(values).not.toHaveProperty("progress");
    expect(values).not.toHaveProperty("completedAt");
    const body = await response.json();
    expect(body.message).toContain("progresso preservado");
  });

  it("matrícula nova continua começando do zero", async () => {
    const response = await POST(post({ userId: 2, courseId: 3 }));
    expect(response.status).toBe(201);
    expect((insertValues.mock.calls[0][0] as Record<string, unknown>).progress).toBe(0);
  });
});

describe("DELETE /api/admin/enrollments — desvincular preserva progresso", () => {
  it("cancela sem zerar progress/completedAt", async () => {
    const response = await DELETE(del({ enrollmentId: 5 }));
    expect(response.status).toBe(200);
    const values = updateSet.mock.calls[0][0] as Record<string, unknown>;
    expect(values).toEqual({ status: "cancelled" });
  });
});
