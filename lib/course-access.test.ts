import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  db: {
    query: {
      enrollments: { findFirst: vi.fn() },
      coursePurchases: { findFirst: vi.fn() },
      manualAccessGrants: { findFirst: vi.fn() },
      courseOffers: { findMany: vi.fn() },
      courseOfferStudents: { findFirst: vi.fn() },
      courseOfferTeacherAssignments: { findMany: vi.fn() },
    },
  },
}));

import { db } from "@/lib/db";
import { getTeacherManagedCourseIds, hasCourseContentAccess, hasCourseEnrollmentAccess, hasCourseProgressAccess, isCourseFree } from "./course-access";

// Fase 2B expandida: regra de acesso a curso (fundação dos cursos) sem teste
// direto. Banco é mock: nenhum dado real, nenhuma conexão.
const query = db.query as unknown as Record<string, Record<string, ReturnType<typeof vi.fn>>>;
const aluno = { id: 7, role: "user", approvalStatus: "approved", deletedAt: null };
const pago = { id: 3, isFree: false, price: "100.00", deletedAt: null };
const gratuito = { id: 4, isFree: true, price: "0", deletedAt: null };

beforeEach(() => {
  for (const tabela of Object.values(query)) for (const fn of Object.values(tabela)) fn.mockReset().mockResolvedValue(undefined);
  query.courseOffers.findMany.mockResolvedValue([]);
  query.courseOfferTeacherAssignments.findMany.mockResolvedValue([]);
});

describe("isCourseFree", () => {
  it("o preço manda: isFree=true com preço > 0 é pago; preço zerado é gratuito", () => {
    expect(isCourseFree(gratuito)).toBe(true);
    expect(isCourseFree({ id: 1, isFree: false, price: 0 })).toBe(true);
    expect(isCourseFree({ id: 1, isFree: null, price: null })).toBe(true);
    expect(isCourseFree(pago)).toBe(false);
    // Correção 24/12/2026: antes vazava conteúdo de graça e não vendia.
    expect(isCourseFree({ id: 1, isFree: true, price: "100.00" })).toBe(false);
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

  it("só admin/superadmin acessam sem matrícula; professor não é privilegiado (A5)", async () => {
    for (const role of ["admin", "super_admin"]) {
      await expect(hasCourseEnrollmentAccess({ ...aluno, role }, pago), role).resolves.toBe(true);
    }
    expect(query.enrollments.findFirst).not.toHaveBeenCalled();

    // Professor sem vínculo explícito com o curso pago: negado (fail closed).
    await expect(hasCourseEnrollmentAccess({ ...aluno, role: "professor" }, pago)).resolves.toBe(false);
    await expect(hasCourseContentAccess({ ...aluno, role: "professor" }, pago)).resolves.toBe(false);
  });

  it("professor com vínculo explícito (dono ou atribuído de oferta) acessa o curso", async () => {
    const professor = { ...aluno, role: "professor" };
    // Dono de oferta do curso pago (id 3).
    query.courseOffers.findMany.mockResolvedValue([{ id: 9, courseId: 3 }]);
    await expect(hasCourseEnrollmentAccess(professor, pago)).resolves.toBe(true);

    // Atribuído a oferta do curso: primeira chamada (dono) vazia, segunda
    // (ofertas atribuídas) devolve o curso.
    query.courseOffers.findMany
      .mockReset()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ courseId: 3 }]);
    query.courseOfferTeacherAssignments.findMany.mockResolvedValue([{ offerId: 9 }]);
    await expect(hasCourseEnrollmentAccess(professor, pago)).resolves.toBe(true);

    // Vínculo em OUTRO curso não libera este.
    query.courseOffers.findMany.mockReset().mockResolvedValue([{ id: 10, courseId: 99 }]);
    query.courseOfferTeacherAssignments.findMany.mockResolvedValue([]);
    await expect(hasCourseEnrollmentAccess(professor, pago)).resolves.toBe(false);
  });

  it("professor sem vínculo ainda entra como aluno se matriculado", async () => {
    query.enrollments.findFirst.mockResolvedValue({ id: 1, status: "active" });
    await expect(hasCourseEnrollmentAccess({ ...aluno, role: "professor" }, pago)).resolves.toBe(true);
  });

  it("getTeacherManagedCourseIds junta dono e atribuído, sem duplicar; id inválido é vazio", async () => {
    query.courseOffers.findMany
      .mockReset()
      .mockResolvedValueOnce([{ id: 9, courseId: 3 }, { id: 10, courseId: 4 }])
      .mockResolvedValueOnce([{ courseId: 4 }, { courseId: 5 }]);
    query.courseOfferTeacherAssignments.findMany.mockResolvedValue([{ offerId: 10 }, { offerId: 11 }]);
    await expect(getTeacherManagedCourseIds(7)).resolves.toEqual([3, 4, 5]);
    await expect(getTeacherManagedCourseIds(0)).resolves.toEqual([]);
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

  it("externo (tipo 4) gratuito NÃO é público: só vínculo ou admin", async () => {
    const externoGratuito = { id: 8, isFree: true, price: "0", courseType: 4, deletedAt: null };
    await expect(hasCourseContentAccess(null, externoGratuito)).resolves.toBe(false);
    await expect(hasCourseContentAccess(aluno, externoGratuito)).resolves.toBe(false);
    // Admin entra; aluno com matrícula ativa entra; cortesia entra.
    await expect(hasCourseContentAccess({ ...aluno, role: "admin" }, externoGratuito)).resolves.toBe(true);
    query.enrollments.findFirst.mockResolvedValue({ id: 1, status: "active" });
    await expect(hasCourseContentAccess(aluno, externoGratuito)).resolves.toBe(true);
    query.enrollments.findFirst.mockResolvedValue(undefined);
    query.manualAccessGrants.findFirst.mockResolvedValue({ id: 1 });
    await expect(hasCourseContentAccess(aluno, externoGratuito)).resolves.toBe(true);
  });

  it("progresso/certificado exigem vínculo mesmo em curso gratuito", async () => {
    await expect(hasCourseProgressAccess(null, gratuito)).resolves.toBe(false);
    await expect(hasCourseProgressAccess(aluno, gratuito)).resolves.toBe(false);
    query.enrollments.findFirst.mockResolvedValue({ id: 1, status: "completed" });
    await expect(hasCourseProgressAccess(aluno, gratuito)).resolves.toBe(true);
  });
});
