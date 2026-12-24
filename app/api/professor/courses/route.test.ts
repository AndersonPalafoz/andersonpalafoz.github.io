import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({ requireTeacherOrAdmin: vi.fn() }));
vi.mock("@/lib/course-access", () => ({ getTeacherManagedCourseIds: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { query: { courses: { findMany: vi.fn() } } } }));

import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { db } from "@/lib/db";
import { GET } from "./route";

// Auditoria A4: escopo do professor nunca por nome do instrutor (editável)
// nem pelo nome fixo do dono da plataforma — só vínculo explícito.
const sessionMock = requireTeacherOrAdmin as unknown as ReturnType<typeof vi.fn>;
const managedMock = getTeacherManagedCourseIds as unknown as ReturnType<typeof vi.fn>;
const coursesMock = db.query.courses.findMany as unknown as ReturnType<typeof vi.fn>;

const catalogo = [
  {
    id: 3,
    title: "Curso vinculado",
    instructor: "Outra Pessoa",
    deletedAt: null,
    googleDriveLinks: "https://drive.exemplo.invalid",
    stripeProductId: "prod_x",
    stripePriceId: "price_x",
  },
  {
    id: 99,
    title: "Curso do dono da plataforma",
    instructor: "Anderson Palafoz",
    deletedAt: null,
    googleDriveLinks: "https://drive.exemplo.invalid",
    stripeProductId: "prod_y",
    stripePriceId: "price_y",
  },
];

beforeEach(() => {
  sessionMock.mockReset();
  managedMock.mockReset().mockResolvedValue([]);
  coursesMock.mockReset().mockResolvedValue(catalogo);
});

describe("GET /api/professor/courses (A4)", () => {
  it("professor renomeado para o nome do instrutor não assume o catálogo", async () => {
    sessionMock.mockResolvedValue({
      user: { id: 7, role: "professor", name: "Anderson Palafoz", email: "prof@exemplo.invalid" },
    });
    const response = await GET();
    await expect(response.json()).resolves.toEqual([]);
  });

  it("professor vê só o curso vinculado, sem Drive/Stripe", async () => {
    sessionMock.mockResolvedValue({
      user: { id: 7, role: "professor", name: "Professora", email: "prof@exemplo.invalid" },
    });
    managedMock.mockResolvedValue([3]);
    const response = await GET();
    const body = await response.json();
    expect(body).toHaveLength(1);
    expect(body[0].id).toBe(3);
    expect(body[0]).not.toHaveProperty("googleDriveLinks");
    expect(body[0]).not.toHaveProperty("stripeProductId");
    expect(body[0]).not.toHaveProperty("stripePriceId");
  });

  it("admin continua vendo o catálogo", async () => {
    sessionMock.mockResolvedValue({ user: { id: 1, role: "super_admin", email: "admin@exemplo.invalid" } });
    const response = await GET();
    const body = await response.json();
    expect(body).toHaveLength(2);
    expect(managedMock).not.toHaveBeenCalled();
  });
});

describe("contrato A4 — resumo do professor", () => {
  it("resumo escopa comentários por vínculo explícito, nunca por nome", () => {
    const source = readFileSync(join(process.cwd(), "app/api/professor/resumo/route.ts"), "utf8");
    expect(source).toContain("getTeacherManagedCourseIds(user.id)");
    expect(source).not.toContain("course.instructor ===");
    expect(source).not.toContain('"Anderson Palafoz"');
  });
});
