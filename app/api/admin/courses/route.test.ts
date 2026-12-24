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
const offerInsertValues: Array<Record<string, unknown>> = [];
vi.mock("@/lib/db", () => ({
  db: {
    insert: vi.fn(),
    transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        insert: vi.fn(() => ({
          values: vi.fn((values: Record<string, unknown>) => {
            offerInsertValues.push(values);
            return { returning: vi.fn(async () => [{ id: 55, status: values.status }]) };
          }),
        })),
      };
      return callback(tx);
    }),
  },
  getCourses: vi.fn(),
  getTrashCourses: vi.fn(),
  getCourseById: vi.fn(),
  createCourse: vi.fn(),
  updateCourse: vi.fn(),
  softDeleteCourse: vi.fn(),
  restoreCourse: vi.fn(),
  deleteCourse: vi.fn(),
}));

import { canManageCourse, requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { createCourse, getCourseById, getCourses, getTrashCourses, updateCourse } from "@/lib/db";
import { SUPER_ADMIN_EMAIL } from "@/lib/role-capabilities";
import { GET, POST, PUT } from "./route";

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

// Itens 2/3: professor cria curso já vinculado (oferta-dono rascunho na
// mesma transação) e status fictício é rejeitado em vez de "salvo".
const createMock = createCourse as unknown as ReturnType<typeof vi.fn>;
const updateMock = updateCourse as unknown as ReturnType<typeof vi.fn>;

describe("POST/PUT /api/admin/courses — criação do professor e status", () => {
  beforeEach(() => {
    offerInsertValues.length = 0;
    createMock.mockReset().mockResolvedValue([
      { id: 9, title: "English A1", level: "A1", category: "Curso de Inglês", modules: 1, isFree: true, price: "0.00", googleDriveLinks: "x", stripePriceId: "price_x" },
    ]);
    updateMock.mockReset();
  });

  it("professor cria curso + oferta-dono draft na transação (não nasce órfão)", async () => {
    sessionMock.mockResolvedValue({ user: { id: 7, role: "professor", name: "Prof", email: "prof@exemplo.invalid" } });
    const response = await POST(new Request("http://localhost/api/admin/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "English A1", level: "A1", category: "Curso de Inglês", modules: 1 }),
    }) as never);
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(Array.isArray(body)).toBe(true);
    expect(body[0].id).toBe(9);
    expect(body[0].offerId).toBe(55);
    expect(body[0].offerStatus).toBe("draft");
    expect(body[0]).not.toHaveProperty("googleDriveLinks");
    expect(body[0]).not.toHaveProperty("stripePriceId");
    // curso gravado dentro da transação (segundo argumento = tx)
    expect(createMock.mock.calls[0][1]).toBeTruthy();
    expect(createMock.mock.calls[0][0]).toMatchObject({ price: 0, isFree: true });
    expect(offerInsertValues).toHaveLength(1);
    expect(offerInsertValues[0]).toMatchObject({ courseId: 9, ownerTeacherId: 7, status: "draft" });
  });

  it("PUT só com status fictício é 400 e não grava nada", async () => {
    sessionMock.mockResolvedValue({ user: { id: 7, role: "professor", email: "prof@exemplo.invalid" } });
    const response = await PUT(new Request("http://localhost/api/admin/courses", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: 9, status: "Ativo & Pronto" }),
    }) as never);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.code).toBe("COURSE_STATUS_NOT_SUPPORTED");
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("POST com status fictício também é 400", async () => {
    sessionMock.mockResolvedValue({ user: { id: 1, role: "admin", email: "admin@exemplo.invalid" } });
    const response = await POST(new Request("http://localhost/api/admin/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "English A1", level: "A1", status: "Lotado" }),
    }) as never);
    expect(response.status).toBe(400);
    expect(createMock).not.toHaveBeenCalled();
  });
});

// Correções 24/12/2026: PUT inexistente/lixeira = 404 (não finge 200),
// preço × gratuito contraditório recusado sem alterar preço de ninguém e
// referências/versão do syllabus preservadas na edição parcial.
const canManageMock = canManageCourse as unknown as ReturnType<typeof vi.fn>;
const byIdMock = getCourseById as unknown as ReturnType<typeof vi.fn>;
const adminSession = { user: { id: 1, role: "admin", email: "admin@exemplo.invalid" } };
const cursoAtual = {
  id: 3, title: "Inglês", level: "A1", isFree: false, price: "100.00",
  purpose: null, espArea: null, courseType: 1, syncModality: "none",
  syllabus: { summary: "Antigo", references: ["Ref A"], version: 2 },
};
const putRequest = (body: unknown) => new Request("http://localhost/api/admin/courses", {
  method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
}) as never;
const postRequest = (body: unknown) => new Request("http://localhost/api/admin/courses", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
}) as never;

describe("PUT/POST /api/admin/courses — 404 e preço × gratuito", () => {
  beforeEach(() => {
    sessionMock.mockReset().mockResolvedValue(adminSession);
    canManageMock.mockReset().mockResolvedValue(true);
    byIdMock.mockReset().mockResolvedValue(cursoAtual);
    updateMock.mockReset().mockResolvedValue([{ ...cursoAtual }]);
    createMock.mockReset().mockResolvedValue([{ id: 9, title: "Novo", level: "A1" }]);
  });

  it("PUT em curso inexistente ou na lixeira responde 404 e não grava", async () => {
    byIdMock.mockResolvedValue(undefined);
    const response = await PUT(putRequest({ id: 999, title: "X" }));
    expect(response.status).toBe(404);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("PUT gratuito com preço > 0 é recusado (400) sem gravar", async () => {
    const response = await PUT(putRequest({ id: 3, isFree: true, price: 100 }));
    expect(response.status).toBe(400);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("PUT só isFree=false em curso gratuito sem preço é recusado pelo par efetivo", async () => {
    byIdMock.mockResolvedValue({ ...cursoAtual, isFree: true, price: "0.00" });
    const response = await PUT(putRequest({ id: 3, isFree: false }));
    expect(response.status).toBe(400);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("PUT só preço em curso gratuito é recusado (precisa marcar pago)", async () => {
    byIdMock.mockResolvedValue({ ...cursoAtual, isFree: true, price: "0.00" });
    const response = await PUT(putRequest({ id: 3, price: 50 }));
    expect(response.status).toBe(400);
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("PUT pago com preço válido grava; edição sem preço não é bloqueada", async () => {
    expect((await PUT(putRequest({ id: 3, isFree: false, price: 120 }))).status).toBe(200);
    expect((await PUT(putRequest({ id: 3, title: "Novo título" }))).status).toBe(200);
    expect(updateMock).toHaveBeenCalledTimes(2);
  });

  it("PUT syllabus sem referências/versão preserva as atuais", async () => {
    const response = await PUT(putRequest({ id: 3, syllabus: { summary: "Novo" } }));
    expect(response.status).toBe(200);
    expect(updateMock.mock.calls[0][1].syllabus).toEqual({ summary: "Novo", references: ["Ref A"], version: 2 });
  });

  it("POST pago sem preço e gratuito com preço são recusados; par coerente cria", async () => {
    expect((await POST(postRequest({ title: "A", level: "A1", isFree: false, price: 0 }))).status).toBe(400);
    expect((await POST(postRequest({ title: "A", level: "A1", isFree: true, price: 50 }))).status).toBe(400);
    expect(createMock).not.toHaveBeenCalled();
    expect((await POST(postRequest({ title: "A", level: "A1", isFree: false, price: 50 }))).status).toBe(201);
  });
});
