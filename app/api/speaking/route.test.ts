import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@/drizzle/schema";
import * as relations from "@/drizzle/relations";

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  requireTeacherOrAdmin: vi.fn(),
  findMany: vi.fn(),
  update: vi.fn(),
  updateSet: vi.fn(),
  updateWhere: vi.fn(),
  returning: vi.fn(),
  createSignedLearningAudioUrl: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession: mocks.getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/admin-auth", () => ({ requireTeacherOrAdmin: mocks.requireTeacherOrAdmin }));
vi.mock("@/lib/db", async () => {
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const queryBuilder = drizzle.mock();
  return {
    db: {
      select: queryBuilder.select.bind(queryBuilder),
      query: { userActivityProgress: { findMany: mocks.findMany } },
      update: mocks.update,
    },
  };
});
vi.mock("@/lib/learning-storage", () => ({ createSignedLearningAudioUrl: mocks.createSignedLearningAudioUrl, getLearningAudioObjectPath: (value: string) => value.replace(/^learning-audio\//, "") }));

import { GET, PATCH, POST } from "./route";

const teacherSession = { user: { id: 7, email: "teacher@example.com", role: "professor" } };
const activity = { id: 12, courseId: 5, offerId: 8, title: "Prática oral" };
const submission = {
  id: 31,
  userId: 22,
  activityId: activity.id,
  audioResponseUrl: "learning-audio/student-attempt/22/attempt.webm",
  teacherFeedback: null,
  score: null,
  status: "in_progress",
  submittedAt: new Date("2026-01-12T10:00:00.000Z"),
  user: { name: "Estudante", email: "student@example.com" },
  activity,
};

function patchRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/speaking", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function query(condition: SQL) {
  return new PgDialect().sqlToQuery(condition);
}

function expectTeacherScope(condition: SQL) {
  const { sql, params } = query(condition);
  expect(sql).toContain('"approvalStatus"');
  expect(sql).toContain('"deletedAt" is null');
  expect(sql).toContain('"course_offers"');
  expect(sql).toContain('"ownerTeacherId"');
  expect(sql).toContain('"course_offer_teacher_assignments"');
  expect(sql).toContain('"teacherId"');
  expect(sql).toContain('"activities"');
  expect(sql).toContain('"course_offer_students"');
  expect(sql).toContain('"deleted_at" is null');
  expect(sql).not.toContain('lower("courses"."instructor")');
  expect(sql).toContain('"userActivityProgress"."activityId"');
  expect(params).toEqual(expect.arrayContaining([7, "professor", "approved"]));
}

describe("API de Speaking — autorização por curso e turma", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireTeacherOrAdmin.mockResolvedValue(teacherSession);
    mocks.findMany.mockResolvedValue([submission]);
    mocks.createSignedLearningAudioUrl.mockResolvedValue("https://storage.example/signed-audio");
    mocks.returning.mockResolvedValue([{ ...submission, status: "completed", score: 90 }]);
    mocks.updateWhere.mockReturnValue({ returning: mocks.returning });
    mocks.updateSet.mockReturnValue({ where: mocks.updateWhere });
    mocks.update.mockReturnValue({ set: mocks.updateSet });
  });

  it("nega listagem e avaliação sem sessão autorizada", async () => {
    mocks.requireTeacherOrAdmin.mockResolvedValue(null);
    expect((await GET(new NextRequest("http://localhost/api/speaking"))).status).toBe(403);
    expect((await PATCH(patchRequest({ progressId: 31, score: 90 }))).status).toBe(403);
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("aplica o escopo docente na consulta antes do limite e retorna áudio assinado", async () => {
    const response = await GET(new NextRequest("http://localhost/api/speaking"));
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.submissions[0].audioUrl).toBe("https://storage.example/signed-audio");
    expectTeacherScope(mocks.findMany.mock.calls[0][0].where);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("mantém os vínculos correlacionados na consulta relacional gerada", async () => {
    await GET(new NextRequest("http://localhost/api/speaking"));
    const builder = drizzle.mock({ schema: { ...schema, ...relations } });
    const sql = builder.query.userActivityProgress.findMany({
      where: mocks.findMany.mock.calls[0][0].where,
      with: { user: true, activity: true },
    }).toSQL().sql;
    expect(sql).toContain('"activities"."id" = "userActivityProgress"."activityId"');
    expect(sql).toContain('"course_offers"."id" = "activities"."offerId"');
    expect(sql).toContain('"course_offer_teacher_assignments"."offerId" = "course_offers"."id"');
    expect(sql).toContain('"course_offer_students"."userId" = "userActivityProgress"."userId"');
  });

  it("não assina nem retorna gravações quando a consulta não encontra submissões autorizadas", async () => {
    mocks.findMany.mockResolvedValue([]);
    const response = await GET(new NextRequest("http://localhost/api/speaking"));
    expect((await response.json()).submissions).toEqual([]);
    expect(mocks.createSignedLearningAudioUrl).not.toHaveBeenCalled();
  });

  it("não assina referência de gravação pertencente a outro aluno", async () => {
    mocks.findMany.mockResolvedValue([{ ...submission, audioResponseUrl: "learning-audio/student-attempt/99/attempt.webm" }]);
    const response = await GET(new NextRequest("http://localhost/api/speaking"));
    expect((await response.json()).submissions).toEqual([]);
    expect(mocks.createSignedLearningAudioUrl).not.toHaveBeenCalled();
  });

  it("não aceita referências arbitrárias pelo envio legado", async () => {
    expect((await POST()).status).toBe(410);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("inclui a autorização atual na própria atualização da avaliação", async () => {
    const response = await PATCH(patchRequest({ progressId: 31, score: 90, feedback: "Boa pronúncia" }));
    expect(response.status).toBe(200);
    expect(mocks.updateSet).toHaveBeenCalledWith({ teacherFeedback: "Boa pronúncia", score: 90, status: "completed" });
    expectTeacherScope(mocks.updateWhere.mock.calls[0][0]);
    expect(query(mocks.updateWhere.mock.calls[0][0]).params).toContain(31);
  });

  it("retorna o mesmo erro para submissão inexistente ou acesso revogado", async () => {
    mocks.returning.mockResolvedValue([]);
    const response = await PATCH(patchRequest({ progressId: 31, score: 90 }));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Submissão não encontrada." });
  });

  it("nota omitida ou null salva feedback sem nota (nunca 100)", async () => {
    expect((await PATCH(patchRequest({ progressId: 31, feedback: "Boa pronúncia" }))).status).toBe(200);
    expect(mocks.updateSet).toHaveBeenCalledWith({ teacherFeedback: "Boa pronúncia", score: null, status: "completed" });
    expect((await PATCH(patchRequest({ progressId: 31, score: null }))).status).toBe(200);
    expect(mocks.updateSet).toHaveBeenLastCalledWith({ teacherFeedback: "", score: null, status: "completed" });
  });

  it("listagem devolve nota vazia como null, não como 0", async () => {
    const response = await GET(new NextRequest("http://localhost/api/speaking"));
    const payload = await response.json();
    expect(payload.submissions[0].score).toBeNull();
  });

  it("rejeita nota inválida sem alterar a submissão", async () => {
    expect((await PATCH(patchRequest({ progressId: 31, score: 101 }))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("revalida a conta administrativa na atualização", async () => {
    mocks.requireTeacherOrAdmin.mockResolvedValue({ user: { id: 3, role: "admin", email: "admin@example.com" } });
    expect((await PATCH(patchRequest({ progressId: 31, score: 85 }))).status).toBe(200);
    const { sql, params } = query(mocks.updateWhere.mock.calls[0][0]);
    expect(sql).toContain('"approvalStatus"');
    expect(sql).toContain('"deletedAt" is null');
    expect(sql).not.toContain('"course_offer_teacher_assignments"');
    expect(sql).toContain("'super_admin'");
    expect(params).toEqual(expect.arrayContaining([3, "approved"]));
  });
});
