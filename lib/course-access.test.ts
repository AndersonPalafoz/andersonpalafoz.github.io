import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {
    query: {
      enrollments: { findFirst: vi.fn() },
      coursePurchases: { findFirst: vi.fn() },
      manualAccessGrants: { findFirst: vi.fn() },
      courseOffers: { findMany: vi.fn() },
      courseOfferStudents: { findFirst: vi.fn() },
    },
  },
}));

import { db } from "@/lib/db";
import { hasCourseContentAccess, hasCourseEnrollmentAccess, hasCourseProgressAccess, isCourseFree } from "./course-access";

// Fase 2B expandida: regra de acesso a curso (fundação dos cursos) sem teste
// direto. Banco é mock: nenhum dado real, nenhuma conexão.
const query = db.query as unknown as Record<string, Record<string, ReturnType<typeof vi.fn>>>;
const aluno = { id: 7, role: "user", approvalStatus: "approved", deletedAt: null };
const pago = { id: 3, isFree: false, price: "100.00", deletedAt: null };
const gratuito = { id: 4, isFree: true, price: "0", deletedAt: null };

beforeEach(() => {
  for (const tabela of Object.values(query)) for (const fn of Object.values(tabela)) fn.mockReset().mockResolvedValue(undefined);
  query.courseOffers.findMany.mockResolvedValue([]);
});

describe("isCourseFree", () => {
  it("gratuito por marca ou preço zerado; pago caso contrário", () => {
    expect(isCourseFree(gratuito)).toBe(true);
    expect(isCourseFree({ id: 1, isFree: false, price: 0 })).toBe(true);
    expect(isCourseFree({ id: 1, isFree: null, price: null })).toBe(true);
    expect(isCourseFree(pago)).toBe(false);
  });
});

describe("acesso ao conteúdo", () => {
  it("curso gratuito é público; curso excluído ou ausente, nunca", async () => {
    await expect(hasCourseContentAccess(null, gratuito)).resolves.toBe(true);
    await expect(hasCourseContentAccess(aluno, { ...gratuito, deletedAt: new Date() })).resolves.toBe(false);
    await expect(hasCourseContentAccess(aluno, null)).resolves.toBe(false);
  });

  it("curso pago exige conta aprovada e ativa", async () => {
    await expect(hasCourseContentAccess(null, pago)).resolves.toBe(false);
    await expect(hasCourseContentAccess({ ...aluno, approvalStatus: "pending" }, pago)).resolves.toBe(false);
    await expect(hasCourseContentAccess({ ...aluno, deletedAt: new Date() }, pago)).resolves.toBe(false);
  });

  it("papéis privilegiados aprovados acessam sem matrícula", async () => {
    for (const role of ["admin", "super_admin", "professor"]) {
      await expect(hasCourseEnrollmentAccess({ ...aluno, role }, pago), role).resolves.toBe(true);
    }
    expect(query.enrollments.findFirst).not.toHaveBeenCalled();
  });

  it("matrícula ativa/concluída, compra cumprida ou liberação manual liberam", async () => {
    query.enrollments.findFirst.mockResolvedValue({ id: 1, status: "active" });
    await expect(hasCourseEnrollmentAccess(aluno, pago)).resolves.toBe(true);

    query.enrollments.findFirst.mockResolvedValue(undefined);
    query.coursePurchases.findFirst.mockResolvedValue({ id: 1, fulfilledAt: new Date() });
    await expect(hasCourseEnrollmentAccess(aluno, pago)).resolves.toBe(true);

    query.coursePurchases.findFirst.mockResolvedValue(undefined);
    query.manualAccessGrants.findFirst.mockResolvedValue({ id: 1 });
    await expect(hasCourseEnrollmentAccess(aluno, pago)).resolves.toBe(true);
  });

  it("compra ainda não cumprida, sozinha, não libera", async () => {
    query.coursePurchases.findFirst.mockResolvedValue({ id: 1, fulfilledAt: null });
    await expect(hasCourseEnrollmentAccess(aluno, pago)).resolves.toBe(false);
  });

  it("matrícula em oferta libera, exceto cancelada", async () => {
    query.courseOffers.findMany.mockResolvedValue([{ id: 9 }]);
    query.courseOfferStudents.findFirst.mockResolvedValue({ id: 1, status: "active" });
    await expect(hasCourseEnrollmentAccess(aluno, pago)).resolves.toBe(true);
    query.courseOfferStudents.findFirst.mockResolvedValue({ id: 1, status: "cancelled" });
    await expect(hasCourseEnrollmentAccess(aluno, pago)).resolves.toBe(false);
  });

  it("progresso/certificado exigem vínculo mesmo em curso gratuito", async () => {
    await expect(hasCourseProgressAccess(null, gratuito)).resolves.toBe(false);
    await expect(hasCourseProgressAccess(aluno, gratuito)).resolves.toBe(false);
    query.enrollments.findFirst.mockResolvedValue({ id: 1, status: "completed" });
    await expect(hasCourseProgressAccess(aluno, gratuito)).resolves.toBe(true);
  });
});
