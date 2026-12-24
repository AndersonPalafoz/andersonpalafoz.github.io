import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/course-access", () => ({ hasCourseContentAccess: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: { query: { users: { findFirst: vi.fn() } } },
  getActivities: vi.fn(),
  getCourseById: vi.fn(),
}));

import { getServerSession } from "next-auth";
import { hasCourseContentAccess } from "@/lib/course-access";
import { getActivities, getCourseById } from "@/lib/db";
import { GET } from "./route";

// Auditoria A1: a lista de atividades do curso não pode levar gabarito de
// listening/reading (nem campo futuro do metadata) para o aluno/visitante.
const sessionMock = getServerSession as unknown as ReturnType<typeof vi.fn>;
const accessMock = hasCourseContentAccess as unknown as ReturnType<typeof vi.fn>;
const activitiesMock = getActivities as unknown as ReturnType<typeof vi.fn>;
const courseMock = getCourseById as unknown as ReturnType<typeof vi.fn>;

const atividadeComGabarito = {
  id: 5,
  courseId: 3,
  offerId: null,
  title: "Listening + Reading",
  description: "Ouça e leia.",
  type: "listening",
  dueDate: null,
  sessionId: null,
  phase: null,
  required: true,
  graded: false,
  esaStage: null,
  lessonId: 2,
  createdAt: new Date("2026-12-01T00:00:00Z"),
  metadata: {
    tag: "unit-1",
    attachments: [{ id: "a1", name: "gabarito.pdf", url: "https://exemplo.invalid/gabarito" }],
    notaInternaDoProfessor: "não mostrar",
    listening: {
      transcript: "TRANSCRICAO-SECRETA",
      ttsText: "TEXTO-TTS-SECRETO",
      questions: [
        {
          id: "q1",
          prompt: "What did she say?",
          options: ["Hello", "Goodbye"],
          correctIndex: 0,
          explanation: "EXPLICACAO-SECRETA",
        },
      ],
    },
    reading: {
      title: "A short text",
      text: "Hello world.",
      questions: [
        {
          id: "r1",
          prompt: "What is it?",
          options: ["A greeting", "A farewell"],
          answer: 0,
          explanation: "EXPLICACAO-READING-SECRETA",
        },
      ],
    },
  },
};

beforeEach(() => {
  sessionMock.mockReset().mockResolvedValue(null); // visitante sem login (curso gratuito)
  accessMock.mockReset().mockResolvedValue(true);
  courseMock.mockReset().mockResolvedValue({ id: 3, isFree: true, price: "0", deletedAt: null });
  activitiesMock.mockReset().mockResolvedValue([atividadeComGabarito]);
});

describe("GET /api/courses/[id]/activities (A1)", () => {
  it("remove gabarito de listening e reading, transcrição, ttsText e campos fora da allowlist", async () => {
    const response = await GET(
      new Request("http://localhost/api/courses/3/activities") as never,
      { params: Promise.resolve({ id: "3" }) },
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    const serialized = JSON.stringify(body);
    for (const segredo of [
      "correctIndex",
      "TRANSCRICAO-SECRETA",
      "TEXTO-TTS-SECRETO",
      "EXPLICACAO-SECRETA",
      "EXPLICACAO-READING-SECRETA",
      "notaInternaDoProfessor",
      "gabarito.pdf",
      '"answer"',
    ]) {
      expect(serialized, segredo).not.toContain(segredo);
    }
    // O enunciado continua visível para responder.
    expect(serialized).toContain("What did she say?");
    expect(body.activities[0].metadata.listening.questions[0].options).toEqual(["Hello", "Goodbye"]);
    expect(body.activities[0].metadata.tag).toBe("unit-1");
  });

  it("sem acesso ao conteúdo, responde 403 e nem busca as atividades", async () => {
    accessMock.mockResolvedValue(false);
    const response = await GET(
      new Request("http://localhost/api/courses/3/activities") as never,
      { params: Promise.resolve({ id: "3" }) },
    );
    expect(response.status).toBe(403);
    expect(activitiesMock).not.toHaveBeenCalled();
  });
});
