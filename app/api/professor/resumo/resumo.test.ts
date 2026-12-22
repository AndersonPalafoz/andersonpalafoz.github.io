import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireTeacherOrAdmin: vi.fn(),
  getUserByEmail: vi.fn(),
  select: vi.fn(),
}));

vi.mock("@/lib/admin-auth", () => ({
  requireTeacherOrAdmin: mocks.requireTeacherOrAdmin,
}));
vi.mock("@/lib/db", () => ({
  getUserByEmail: mocks.getUserByEmail,
  db: { select: mocks.select },
}));

import { GET } from "./route";

describe("Teacher summary API contracts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireTeacherOrAdmin.mockResolvedValue(null);
  });

  it("rejects unauthenticated requests", async () => {
    const response = await GET();
    expect(response.status).toBe(403);
  });

  it("rejects non-teacher users", async () => {
    // requireTeacherOrAdmin relê o banco e só aprova professor/admin
    // aprovado e não excluído; aluno comum recebe null do guarda.
    mocks.requireTeacherOrAdmin.mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(403);
    expect(mocks.getUserByEmail).not.toHaveBeenCalled();
  });
});

export {};
