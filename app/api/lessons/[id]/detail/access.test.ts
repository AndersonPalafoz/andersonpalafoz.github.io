import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: vi.fn(), user: vi.fn(), lesson: vi.fn(), module: vi.fn(), course: vi.fn(),
  enrollment: vi.fn(), purchase: vi.fn(), grant: vi.fn(), materials: vi.fn(), activities: vi.fn(),
  progress: vi.fn(), activityProgress: vi.fn(),
}));
vi.mock("next-auth", () => ({ getServerSession: mocks.session }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/db", () => ({
  getLessonById: mocks.lesson, getModuleById: mocks.module, getCourseById: mocks.course,
  db: { query: {
    users: { findFirst: mocks.user }, enrollments: { findFirst: mocks.enrollment },
    coursePurchases: { findFirst: mocks.purchase }, manualAccessGrants: { findFirst: mocks.grant },
    materials: { findMany: mocks.materials }, activities: { findMany: mocks.activities },
    lessonProgress: { findFirst: mocks.progress }, userActivityProgress: { findMany: mocks.activityProgress },
  } },
}));
vi.mock("@/lib/lesson-pedagogy", () => ({ getLessonBody: (value: unknown) => value, getLessonPedagogy: () => ({}) }));
vi.mock("@/lib/learning-storage", () => ({ createSignedLearningAudioUrl: vi.fn(), getLearningAudioObjectPath: vi.fn() }));
import { GET } from "./route";

const request = new Request("http://localhost/api/lessons/1/detail") as any;
const context = { params: Promise.resolve({ id: "1" }) };

describe("autorização de conteúdo de aula", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.lesson.mockResolvedValue({ id: 1, moduleId: 2, content: "conteúdo protegido" });
    mocks.module.mockResolvedValue({ id: 2, courseId: 3 });
    mocks.course.mockResolvedValue({ id: 3, isFree: false, courseType: 1, deletedAt: null });
    mocks.materials.mockResolvedValue([]);
    mocks.activities.mockResolvedValue([]);
    mocks.activityProgress.mockResolvedValue([]);
  });
  it("nega acesso anônimo ao curso pago antes de buscar materiais", async () => {
    const response = await GET(request, context);
    expect(response.status).toBe(403);
    expect(mocks.materials).not.toHaveBeenCalled();
  });
  it("nega conta suspensa mesmo com matrícula", async () => {
    mocks.session.mockResolvedValue({ user: { email: "aluno@example.com" } });
    mocks.user.mockResolvedValue({ id: 4, role: "user", approvalStatus: "approved", deletedAt: new Date() });
    mocks.enrollment.mockResolvedValue({ userId: 4 });
    expect((await GET(request, context)).status).toBe(403);
    expect(mocks.enrollment).not.toHaveBeenCalled();
  });
  it("permite aluno ativo com matrícula autorizada", async () => {
    mocks.session.mockResolvedValue({ user: { email: "aluno@example.com" } });
    mocks.user.mockResolvedValue({ id: 4, role: "user", approvalStatus: "approved", deletedAt: null });
    mocks.enrollment.mockResolvedValue({ userId: 4 });
    const response = await GET(request, context);
    expect(response.status).toBe(200);
    expect((await response.json()).lesson.content).toBe("conteúdo protegido");
  });
  it("mantém conteúdo gratuito público", async () => {
    mocks.course.mockResolvedValue({ id: 3, isFree: true, courseType: 1, deletedAt: null });
    expect((await GET(request, context)).status).toBe(200);
  });
});
