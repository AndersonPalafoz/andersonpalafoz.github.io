import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";

vi.mock("@/lib/db", () => ({
  db: {
    query: {
      enrollments: { findFirst: vi.fn() },
      coursePurchases: { findFirst: vi.fn() },
      manualAccessGrants: { findFirst: vi.fn() },
      courseOffers: { findMany: vi.fn() },
      courseOfferStudents: { findFirst: vi.fn() },
      courseOfferTeacherAssignments: { findMany: vi.fn() },
      courses: { findFirst: vi.fn() },
    },
    select: vi.fn(),
  },
}));

import { db } from "@/lib/db";
import { getAccessibleCourseIds, hasMaterialAccess, materialAccessWhere } from "./material-access";

// Auditoria A5: professor não é privilegiado em material do aluno de curso
// alheio. Banco é mock: nenhum dado real, nenhuma conexão.
const query = db.query as unknown as Record<string, Record<string, ReturnType<typeof vi.fn>>>;
const selectMock = db.select as unknown as ReturnType<typeof vi.fn>;
const professor = { id: 7, role: "professor", approvalStatus: "approved", deletedAt: null };
const materialAluno = {
  id: 20,
  isPublic: false,
  courseId: 3,
  instructorId: 99,
  deletedAt: null,
  audience: "aluno",
  kind: "material_aluno",
};

beforeEach(() => {
  for (const tabela of Object.values(query)) {
    for (const fn of Object.values(tabela)) fn.mockReset().mockResolvedValue(undefined);
  }
  query.courseOffers.findMany.mockResolvedValue([]);
  query.courseOfferTeacherAssignments.findMany.mockResolvedValue([]);
  query.courses.findFirst.mockResolvedValue({ id: 3, isFree: false, price: "100.00", deletedAt: null });
  selectMock.mockReset();
});

describe("hasMaterialAccess — professor sem privilégio global (A5)", () => {
  it("professor sem vínculo não acessa material do aluno de curso pago alheio", async () => {
    await expect(hasMaterialAccess(professor, materialAluno)).resolves.toBe(false);
  });

  it("professor com vínculo explícito no curso acessa o material do aluno dele", async () => {
    query.courseOffers.findMany.mockResolvedValue([{ id: 9, courseId: 3 }]);
    await expect(hasMaterialAccess(professor, materialAluno)).resolves.toBe(true);
  });

  it("professor autor e admin continuam acessando; material do professor alheio, nunca", async () => {
    await expect(hasMaterialAccess(professor, { ...materialAluno, instructorId: 7 })).resolves.toBe(true);
    await expect(
      hasMaterialAccess({ ...professor, role: "admin" }, materialAluno),
    ).resolves.toBe(true);
    const gabarito = { ...materialAluno, audience: "professor", kind: "gabarito" };
    await expect(hasMaterialAccess(professor, gabarito)).resolves.toBe(false);
    await expect(hasMaterialAccess(professor, { ...gabarito, instructorId: 7 })).resolves.toBe(true);
  });

  it("material público segue público; sem curso e sem autoria, professor não acessa", async () => {
    await expect(hasMaterialAccess(professor, { ...materialAluno, isPublic: true })).resolves.toBe(true);
    await expect(hasMaterialAccess(professor, { ...materialAluno, courseId: null })).resolves.toBe(false);
  });
});

describe("getAccessibleCourseIds / materialAccessWhere (A5)", () => {
  it("inclui os cursos gerenciados pelo professor, além dos vínculos de aluno", async () => {
    const rowsPorChamada = [
      [{ courseId: 1 }], // matrículas
      [{ courseId: 2, fulfilledAt: new Date() }], // compras
      [], // liberações manuais
      [{ courseId: 6, status: "active" }], // ofertas como aluno
    ];
    selectMock.mockImplementation(() => ({
      from: () => ({
        where: () => Promise.resolve(rowsPorChamada.shift() ?? []),
        innerJoin: () => ({ where: () => Promise.resolve(rowsPorChamada.shift() ?? []) }),
      }),
    }));
    query.courseOffers.findMany.mockResolvedValue([{ id: 9, courseId: 3 }]);

    await expect(getAccessibleCourseIds(professor)).resolves.toEqual(
      expect.arrayContaining([1, 2, 3, 6]),
    );
  });

  it("lista do professor é filtrada pelos cursos vinculados e pela autoria", () => {
    const where = materialAccessWhere(professor, [3], []);
    const { sql, params } = new PgDialect().sqlToQuery(where as never);
    // Sem o antigo ramo privilegiado, a condição amarra courseId aos cursos
    // vinculados (3) e mantém a autoria (instructorId 7) como alternativa.
    expect(sql).toContain('"courseId"');
    expect(sql).toContain('"instructorId"');
    expect(params).toContain(3);
    expect(params).toContain(7);
  });

  it("admin continua com escopo global na lista", () => {
    const where = materialAccessWhere({ ...professor, role: "super_admin" }, [], []);
    const { sql, params } = new PgDialect().sqlToQuery(where as never);
    expect(sql).not.toContain('"courseId"');
    expect(params).not.toContain(3);
  });
});
