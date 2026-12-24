import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({
  requireTeacherOrAdmin: vi.fn(),
  requireAdmin: vi.fn(),
  canManageCourse: vi.fn(),
  canManageMaterial: vi.fn(),
  canManageCourseOffer: vi.fn(),
}));
vi.mock("@/lib/admin-audit", () => ({
  ADMIN_AUDIT_ACTIONS: { SOFT_DELETE: "soft_delete" },
  logAdminActivity: vi.fn(async () => undefined),
}));
vi.mock("@/lib/db", () => ({
  db: {
    query: {
      materials: { findFirst: vi.fn(), findMany: vi.fn() },
      users: { findFirst: vi.fn() },
      courses: { findMany: vi.fn() },
      externalClasses: { findMany: vi.fn() },
      courseOffers: { findFirst: vi.fn() },
      lessonNotes: { findFirst: vi.fn(), findMany: vi.fn() },
    },
    select: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    insert: vi.fn(),
  },
  getMaterials: vi.fn(),
  getTrashMaterials: vi.fn(),
  createMaterial: vi.fn(),
  parseMaterialPrice: vi.fn((value: unknown) => ({ ok: true, price: value })),
  updateMaterial: vi.fn(),
  softDeleteMaterial: vi.fn(),
  restoreMaterial: vi.fn(),
  deleteMaterial: vi.fn(),
}));

import {
  canManageCourseOffer,
  canManageMaterial,
  requireAdmin,
  requireTeacherOrAdmin,
} from "@/lib/admin-auth";
import { db, getMaterials } from "@/lib/db";
import { SUPER_ADMIN_EMAIL } from "@/lib/role-capabilities";
import { PATCH as patchSession } from "./sessions/route";
import { GET as getMaterialsRoute } from "./materials/route";
import { DELETE as deleteMaterialById } from "./materials/[id]/route";
import { DELETE as deleteNote } from "./notes/route";

// Auditoria M9: o e-mail do superadmin, sozinho, nunca concede escopo
// global. Cenário: conta principal rebaixada a professor (papel do banco =
// professor) — volta ao escopo de professor em todas as rotas citadas.
const teacherSessionMock = requireTeacherOrAdmin as unknown as ReturnType<typeof vi.fn>;
const adminSessionMock = requireAdmin as unknown as ReturnType<typeof vi.fn>;
const canManageOfferMock = canManageCourseOffer as unknown as ReturnType<typeof vi.fn>;
const canManageMaterialMock = canManageMaterial as unknown as ReturnType<typeof vi.fn>;
const getMaterialsMock = getMaterials as unknown as ReturnType<typeof vi.fn>;
const dbMock = db as unknown as {
  query: Record<string, Record<string, ReturnType<typeof vi.fn>>>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
};

const professorComEmailDoDono = {
  user: { id: 7, role: "professor", name: "Anderson Palafoz", email: SUPER_ADMIN_EMAIL },
};
const admin = { user: { id: 1, role: "admin", name: "Admin", email: "admin@exemplo.invalid" } };

beforeEach(() => {
  teacherSessionMock.mockReset();
  adminSessionMock.mockReset();
  canManageOfferMock.mockReset().mockResolvedValue(false);
  canManageMaterialMock.mockReset().mockResolvedValue(false);
  getMaterialsMock.mockReset().mockResolvedValue([]);
  for (const tabela of Object.values(dbMock.query)) {
    for (const fn of Object.values(tabela)) fn.mockReset().mockResolvedValue(undefined);
  }
  dbMock.update.mockReset();
  dbMock.delete.mockReset();
});

describe("M9 — e-mail do superadmin sem papel não concede escopo global", () => {
  it("sessions: professor com o e-mail não gerencia turma alheia", async () => {
    teacherSessionMock.mockResolvedValue(professorComEmailDoDono);
    const response = await patchSession(
      new Request("http://localhost/api/admin/sessions", {
        method: "PATCH",
        body: JSON.stringify({ id: 1, offerId: 2, title: "Aula", scheduledAt: "2026-12-24T10:00:00Z" }),
      }),
    );
    expect(response.status).toBe(403);
    expect(canManageOfferMock).toHaveBeenCalled();
  });

  it("materials: professor com o e-mail lista só os próprios materiais", async () => {
    teacherSessionMock.mockResolvedValue(professorComEmailDoDono);
    const response = await getMaterialsRoute(new Request("http://localhost/api/admin/materials") as never);
    expect(response.status).toBe(200);
    expect(getMaterialsMock).toHaveBeenCalledWith(7);

    teacherSessionMock.mockResolvedValue(admin);
    await getMaterialsRoute(new Request("http://localhost/api/admin/materials") as never);
    expect(getMaterialsMock).toHaveBeenLastCalledWith(undefined);
  });

  it("materials/[id]: professor com o e-mail não exclui definitivamente material alheio", async () => {
    teacherSessionMock.mockResolvedValue(professorComEmailDoDono);
    dbMock.query.materials.findFirst.mockResolvedValue({ id: 20, instructorId: 99 });
    const response = await deleteMaterialById(
      new Request("http://localhost/api/admin/materials/20", { method: "DELETE" }) as never,
      { params: Promise.resolve({ id: "20" }) },
    );
    expect(response.status).toBe(403);
    expect(dbMock.delete).not.toHaveBeenCalled();
  });

  it("notes: sem papel admin, o e-mail não autoriza excluir anotação", async () => {
    adminSessionMock.mockResolvedValue(professorComEmailDoDono);
    const response = await deleteNote(
      new Request("http://localhost/api/admin/notes?id=5", { method: "DELETE" }) as never,
    );
    expect(response.status).toBe(403);
  });

  it("nenhuma rota citada compara e-mail com SUPER_ADMIN_EMAIL para autorizar", () => {
    const rotas = [
      "app/api/admin/sessions/route.ts",
      "app/api/admin/materials/route.ts",
      "app/api/admin/materials/[id]/route.ts",
      "app/api/admin/courses/route.ts",
      "app/api/admin/trash-count/route.ts",
      "app/api/admin/notes/route.ts",
    ];
    for (const rota of rotas) {
      const source = readFileSync(join(process.cwd(), rota), "utf8");
      expect(source, rota).not.toContain("SUPER_ADMIN_EMAIL");
      expect(source, rota).toContain("isAdminRole");
    }
  });
});
