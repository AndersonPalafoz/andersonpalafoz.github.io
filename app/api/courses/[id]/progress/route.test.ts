import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/next", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/admin-auth", () => ({ requireApprovedUser: vi.fn() }));
vi.mock("@/lib/course-access", () => ({ hasCourseProgressAccess: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    query: {
      courses: { findFirst: vi.fn() },
      modules: { findMany: vi.fn() },
      lessons: { findMany: vi.fn() },
      lessonProgress: { findMany: vi.fn() },
    },
  },
  updateCourseProgress: vi.fn(),
}));

import { getServerSession } from "next-auth/next";
import { requireApprovedUser } from "@/lib/admin-auth";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { db, updateCourseProgress } from "@/lib/db";
import { POST } from "./route";

// Correção 24/12/2026: o cliente não declara mais o próprio progresso.
const sessionMock = getServerSession as unknown as ReturnType<typeof vi.fn>;
const authMock = requireApprovedUser as unknown as ReturnType<typeof vi.fn>;
const accessMock = hasCourseProgressAccess as unknown as ReturnType<typeof vi.fn>;
const updateMock = updateCourseProgress as unknown as ReturnType<typeof vi.fn>;
const query = db.query as unknown as Record<string, Record<string, ReturnType<typeof vi.fn>>>;

function request(body: unknown) {
  return new Request("http://localhost/api/courses/3/progress", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionMock.mockResolvedValue({ user: { email: "aluno@example.invalid" } });
  authMock.mockResolvedValue({ user: { id: 7, role: "user", approvalStatus: "approved" } });
  accessMock.mockResolvedValue(true);
  query.courses.findFirst.mockResolvedValue({ id: 3, deletedAt: null });
  query.modules.findMany.mockResolvedValue([{ id: 10 }]);
  query.lessons.findMany.mockResolvedValue([{ id: 100 }, { id: 101 }]);
  // Só UMA aula concluída de verdade no banco.
  query.lessonProgress.findMany.mockResolvedValue([{ lessonId: 100 }]);
  updateMock.mockResolvedValue([]);
});

describe("POST /api/courses/[id]/progress", () => {
  it("ignora lessonsCompleted/totalLessons do cliente e deriva do banco", async () => {
    const response = await POST(request({ lessonsCompleted: 200, totalLessons: 200 }), {
      params: Promise.resolve({ id: "3" }),
    });
    expect(response.status).toBe(200);
    expect(updateMock).toHaveBeenCalledWith(7, 3, 1, 2);
    const payload = await response.json();
    expect(payload.lessonsCompleted).toBe(1);
    expect(payload.totalLessons).toBe(2);
    expect(payload.percentageCompleted).toBe(50);
  });

  it("curso inválido é 400 e sem vínculo é 403, sem gravar nada", async () => {
    const invalid = await POST(request({}), { params: Promise.resolve({ id: "abc" }) });
    expect(invalid.status).toBe(400);

    accessMock.mockResolvedValue(false);
    const forbidden = await POST(request({ lessonsCompleted: 2, totalLessons: 2 }), {
      params: Promise.resolve({ id: "3" }),
    });
    expect(forbidden.status).toBe(403);
    expect(updateMock).not.toHaveBeenCalled();
  });
});
