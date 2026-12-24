import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {
    query: {
      users: { findFirst: vi.fn(), findMany: vi.fn(async () => []) },
      courses: { findMany: vi.fn() },
      courseOffers: { findMany: vi.fn(async () => []) },
      courseOfferTeacherAssignments: { findMany: vi.fn(async () => []) },
      materials: { findMany: vi.fn(async () => []) },
      activities: { findMany: vi.fn(async () => []) },
      enrollments: { findMany: vi.fn(async () => []) },
    },
  },
}));
vi.mock("@/lib/course-context-server", () => ({
  explicitContextId: vi.fn(() => null),
  loadContextAssignments: vi.fn(async () => []),
}));

import { db } from "@/lib/db";
import { getTeacherCourses, getTeacherDashboardData, getTeacherStudents } from "@/lib/teacher";

const userMock = db.query.users.findFirst as unknown as ReturnType<typeof vi.fn>;
const coursesMock = db.query.courses.findMany as unknown as ReturnType<typeof vi.fn>;
const offersMock = db.query.courseOffers.findMany as unknown as ReturnType<typeof vi.fn>;

const allCourses = [
  { id: 3, title: "Meu curso", description: null },
  { id: 99, title: "Curso alheio", description: null },
];

function account(patch: Record<string, unknown>) {
  return {
    id: 7,
    email: "prof@exemplo.invalid",
    role: "professor",
    approvalStatus: "approved",
    deletedAt: null,
    mustChangePassword: false,
    ...patch,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  coursesMock.mockResolvedValue(allCourses);
  offersMock.mockResolvedValue([{ id: 10, courseId: 3 }]);
  (db.query.courseOfferTeacherAssignments.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([]);
  (db.query.users.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([{ id: 1, role: "user" }]);
  (db.query.materials.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([]);
  (db.query.activities.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([]);
  (db.query.enrollments.findMany as unknown as ReturnType<typeof vi.fn>).mockResolvedValue([]);
});

describe("listagem do professor — fail closed (item 1)", () => {
  it("sem e-mail/usuário não vê curso nenhum (null não é mais 'vê tudo')", async () => {
    userMock.mockResolvedValue(undefined);
    await expect(getTeacherCourses()).resolves.toEqual([]);
    await expect(getTeacherCourses("ninguem@exemplo.invalid")).resolves.toEqual([]);
  });

  it.each([
    ["professor pendente", { approvalStatus: "pending" }],
    ["professor recusado", { approvalStatus: "rejected" }],
    ["professor excluído", { deletedAt: new Date() }],
    ["professor com senha temporária", { mustChangePassword: true }],
    ["aluno", { role: "user" }],
  ])("%s não vê curso nenhum", async (_label, patch) => {
    userMock.mockResolvedValue(account(patch));
    await expect(getTeacherCourses("prof@exemplo.invalid")).resolves.toEqual([]);
    await expect(getTeacherStudents("prof@exemplo.invalid")).resolves.toEqual([]);
  });

  it("professor aprovado vê só o curso vinculado por oferta", async () => {
    userMock.mockResolvedValue(account({}));
    const courses = await getTeacherCourses("prof@exemplo.invalid");
    expect(courses.map((course) => course.id)).toEqual([3]);
  });

  it("admin aprovado continua vendo tudo", async () => {
    userMock.mockResolvedValue(account({ role: "admin" }));
    const courses = await getTeacherCourses("prof@exemplo.invalid");
    expect(courses.map((course) => course.id)).toEqual([3, 99]);
  });

  it("admin pendente também é fail closed no dashboard", async () => {
    userMock.mockResolvedValue(account({ role: "admin", approvalStatus: "pending" }));
    const data = await getTeacherDashboardData("prof@exemplo.invalid");
    expect(data.stats.totalCourses).toBe(0);
    expect(data.recentCourses).toEqual([]);
    expect(data.recentStudents).toEqual([]);
  });
});
