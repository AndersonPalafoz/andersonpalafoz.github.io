import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  requireTeacherOrAdmin: vi.fn(),
  canManageCourse: vi.fn(),
  canManageCourseOffer: vi.fn(),
  findMany: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  updateSet: vi.fn(),
  updateWhere: vi.fn(),
  returning: vi.fn(),
  createSignedLearningAudioUrl: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession: mocks.getServerSession }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/admin-auth", () => ({
  requireTeacherOrAdmin: mocks.requireTeacherOrAdmin,
  canManageCourse: mocks.canManageCourse,
  canManageCourseOffer: mocks.canManageCourseOffer,
}));
vi.mock("@/lib/db", () => ({
  db: {
    query: {
      userActivityProgress: {
        findMany: mocks.findMany,
        findFirst: mocks.findFirst,
      },
    },
    update: mocks.update,
  },
}));
vi.mock("@/lib/learning-storage", () => ({
  createSignedLearningAudioUrl: mocks.createSignedLearningAudioUrl,
}));

import { GET, PATCH } from "./route";

const teacherSession = { user: { id: 7, email: "teacher@example.com", role: "professor" } };
const activity = { id: 12, courseId: 5, offerId: null, title: "Prática oral" };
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

describe("API de Speaking — autorização por curso", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireTeacherOrAdmin.mockResolvedValue(teacherSession);
    mocks.canManageCourse.mockResolvedValue(false);
    mocks.canManageCourseOffer.mockResolvedValue(false);
    mocks.findMany.mockResolvedValue([submission]);
    mocks.findFirst.mockResolvedValue(submission);
    mocks.createSignedLearningAudioUrl.mockResolvedValue("https://storage.example/signed-audio");
    mocks.returning.mockResolvedValue([{ ...submission, status: "completed", score: 90 }]);
    mocks.updateWhere.mockReturnValue({ returning: mocks.returning });
    mocks.updateSet.mockReturnValue({ where: mocks.updateWhere });
    mocks.update.mockReturnValue({ set: mocks.updateSet });
  });

  it("nega listagem para usuário sem papel autorizado", async () => {
    mocks.requireTeacherOrAdmin.mockResolvedValue(null);

    const response = await GET(new NextRequest("http://localhost/api/speaking"));
    const payload = await response.json();

    expect(response.status).toBe(403);
    expect(payload.submissions).toBeUndefined();
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("não expõe gravações de cursos não atribuídos ao professor", async () => {
    const response = await GET(new NextRequest("http://localhost/api/speaking"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.submissions).toEqual([]);
    expect(mocks.canManageCourse).toHaveBeenCalledWith(teacherSession, activity.courseId);
    expect(mocks.createSignedLearningAudioUrl).not.toHaveBeenCalled();
  });

  it("lista apenas gravações autorizadas com URL assinada", async () => {
    mocks.canManageCourse.mockResolvedValue(true);

    const response = await GET(new NextRequest("http://localhost/api/speaking"));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.submissions).toHaveLength(1);
    expect(payload.submissions[0].audioUrl).toBe("https://storage.example/signed-audio");
    expect(mocks.createSignedLearningAudioUrl).toHaveBeenCalledWith(submission.audioResponseUrl);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("não avalia submissão de curso não atribuído e não executa UPDATE", async () => {
    const response = await PATCH(patchRequest({ progressId: submission.id, score: 90, feedback: "Muito bem" }));

    expect(response.status).toBe(404);
    expect(mocks.canManageCourse).toHaveBeenCalledWith(teacherSession, activity.courseId);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("permite avaliação no curso atribuído e limita nota ao intervalo válido", async () => {
    mocks.canManageCourse.mockResolvedValue(true);

    const response = await PATCH(patchRequest({ progressId: submission.id, score: 90, feedback: "Boa pronúncia" }));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.success).toBe(true);
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.updateSet).toHaveBeenCalledWith({
      teacherFeedback: "Boa pronúncia",
      score: 90,
      status: "completed",
    });
  });

  it("rejeita nota fora do intervalo sem alterar a submissão", async () => {
    mocks.canManageCourse.mockResolvedValue(true);

    const response = await PATCH(patchRequest({ progressId: submission.id, score: 101 }));

    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("permite administrador revisar submissão sem verificar atribuição docente", async () => {
    mocks.requireTeacherOrAdmin.mockResolvedValue({ user: { role: "admin", email: "admin@example.com" } });

    const response = await PATCH(patchRequest({ progressId: submission.id, score: 85 }));

    expect(response.status).toBe(200);
    expect(mocks.canManageCourse).not.toHaveBeenCalled();
    expect(mocks.canManageCourseOffer).not.toHaveBeenCalled();
  });
});
