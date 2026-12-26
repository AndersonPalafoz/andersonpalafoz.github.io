import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({
  requireTeacherOrAdmin: vi.fn(async () => ({ user: { id: 7, role: "professor" } })),
  canManageCourse: vi.fn(async () => true),
}));
vi.mock("@/lib/db", () => ({
  db: {
    query: {
      courses: { findFirst: vi.fn() },
      modules: { findMany: vi.fn(async () => [{ id: 1, courseId: 3, title: "Módulo 1", order: 1 }]) },
      lessons: { findMany: vi.fn(async () => []) },
    },
  },
}));

import { db } from "@/lib/db";
import { GET } from "./route";

const courseMock = db.query.courses.findFirst as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  courseMock.mockResolvedValue({ id: 3, title: "Inglês A1", level: "A1", category: null, modules: 1 });
  (db.query.modules.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([
    { id: 1, courseId: 3, title: "Módulo 1", order: 1 },
  ]);
});

describe("GET /api/admin/courses/[id]/modules — projeção mínima (item 6)", () => {
  it("não pede nem devolve Drive/Stripe do curso cru", async () => {
    const response = await GET(new Request("http://localhost") as never, { params: Promise.resolve({ id: "3" }) });
    expect(response.status).toBe(200);
    const columns = courseMock.mock.calls[0][0].columns;
    expect(columns).toEqual({ id: true, title: true, level: true, category: true, modules: true });
    expect(columns).not.toHaveProperty("googleDriveLinks");
    expect(columns).not.toHaveProperty("stripeProductId");
    expect(columns).not.toHaveProperty("stripePriceId");
    const body = await response.json();
    expect(body.course).not.toHaveProperty("googleDriveLinks");
    expect(body.modules).toHaveLength(1);
  });
});
