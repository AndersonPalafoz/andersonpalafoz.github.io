import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({
  requireTeacherOrAdmin: vi.fn(),
  canManageCourse: vi.fn(),
}));
vi.mock("@/lib/course-access", () => ({ getTeacherManagedCourseIds: vi.fn() }));
vi.mock("@/lib/course-context-server", () => ({
  explicitContextId: vi.fn(() => null),
  loadContextAssignments: vi.fn(async () => []),
  setContextAssignment: vi.fn(async () => true),
}));
vi.mock("@/lib/course-deletion-impact", () => ({
  describeCourseDeletionImpact: vi.fn(() => ""),
  getCourseDeletionImpact: vi.fn(async () => ({ total: 0 })),
}));
vi.mock("@/lib/db", () => ({
  db: { insert: vi.fn() },
  getCourses: vi.fn(),
  getTrashCourses: vi.fn(),
  getCourseById: vi.fn(),
  createCourse: vi.fn(),
  updateCourse: vi.fn(),
  softDeleteCourse: vi.fn(),
  restoreCourse: vi.fn(),
  deleteCourse: vi.fn(),
}));

import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { getCourses, getTrashCourses } from "@/lib/db";
import { SUPER_ADMIN_EMAIL } from "@/lib/role-capabilities";
import { GET } from "./route";

const source = readFileSync(new URL("./route.ts", import.meta.url), "utf8");

describe("cursos gerenciados por professor", () => {
  it("autoriza professores e preserva a autoria no momento da criação", () => {
    expect(source).toContain('import { requireTeacherOrAdmin, canManageCourse } from "@/lib/admin-auth"');
    expect(source).toContain("const admin = await requireTeacherOrAdmin()");
    expect(source).toContain('const isProfessor = admin.user.role === "professor";');
  });

  it("mantém a exclusão definitiva fora do escopo docente", () => {
    expect(source).toContain("A exclusão definitiva de cursos é exclusiva do superadministrador.");
  });

  it("escopo da listagem não usa e-mail do superadmin nem nome do instrutor (A4/M9)", () => {
    expect(source).not.toContain("SUPER_ADMIN_EMAIL");
    expect(source).toContain("getTeacherManagedCourseIds(admin.user.id)");
    expect(source).toContain("const isGlobal = isAdminRole(admin.user.role);");
  });
});

// Auditoria A4+M9: professor (mesmo com o e-mail/nome do dono da plataforma,
// ex.: conta rebaixada) só lista os cursos que gerencia por vínculo
// explícito, inclusive na lixeira; escopo global é só por papel.
const sessionMock = requireTeacherOrAdmin as unknown as ReturnType<typeof vi.fn>;
const managedMock = getTeacherManagedCourseIds as unknown as ReturnType<typeof vi.fn>;
const coursesMock = getCourses as unknown as ReturnType<typeof vi.fn>;
const trashMock = getTrashCourses as unknown as ReturnType<typeof vi.fn>;

const cursoVinculado = {
  id: 3,
  title: "Inglês vinculado",
  category: null,
  modality: null,
  instructor: "Outra Pessoa",
  googleDriveLinks: "https://drive.exemplo.invalid",
  stripeProductId: "prod_x",
  stripePriceId: "price_x",
};
const cursoAlheio = { ...cursoVinculado, id: 99, title: "Inglês alheio", instructor: "Anderson Palafoz" };

beforeEach(() => {
  sessionMock.mockReset();
  managedMock.mockReset().mockResolvedValue([3]);
  coursesMock.mockReset().mockResolvedValue([cursoVinculado, cursoAlheio]);
  trashMock.mockReset().mockResolvedValue([cursoVinculado, cursoAlheio]);
});

describe("GET /api/admin/courses — escopo do professor (A4/M9)", () => {
  it("professor com e-mail e nome do dono não ganha escopo global", async () => {
    sessionMock.mockResolvedValue({
      user: { id: 7, role: "professor", name: "Anderson Palafoz", email: SUPER_ADMIN_EMAIL },
    });
    const response = await GET(new Request("http://localhost/api/admin/courses") as never);
    const body = await response.json();
    expect(body).toHaveLength(1);
    expect(body[0].id).toBe(3);
    expect(body[0]).not.toHaveProperty("googleDriveLinks");
    expect(body[0]).not.toHaveProperty("stripeProductId");
  });

  it("lixeira do professor também é só dos cursos vinculados", async () => {
    sessionMock.mockResolvedValue({
      user: { id: 7, role: "professor", name: "Anderson Palafoz", email: SUPER_ADMIN_EMAIL },
    });
    const response = await GET(new Request("http://localhost/api/admin/courses?mode=trash") as never);
    const body = await response.json();
    expect(body).toHaveLength(1);
    expect(body[0].id).toBe(3);
  });

  it("admin lista tudo, sem consultar vínculo", async () => {
    sessionMock.mockResolvedValue({ user: { id: 1, role: "admin", email: "admin@exemplo.invalid" } });
    const response = await GET(new Request("http://localhost/api/admin/courses") as never);
    const body = await response.json();
    expect(body).toHaveLength(2);
    expect(managedMock).not.toHaveBeenCalled();
  });
});
