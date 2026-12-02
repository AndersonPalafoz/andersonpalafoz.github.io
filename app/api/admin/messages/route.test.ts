import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@/lib/admin-auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/db", () => ({
  db: { select: mocks.select, update: mocks.update },
}));

import { GET, PUT } from "./route";

describe("API administrativa de mensagens", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdmin.mockResolvedValue(null);
  });

  it("nega a listagem antes de consultar mensagens sem guarda válida", async () => {
    const response = await GET();

    expect(response.status).toBe(403);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("nega alteração antes de consultar ou atualizar mensagens sem guarda válida", async () => {
    const request = new Request("http://localhost/api/admin/messages", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: 1, isRead: true }),
    });

    const response = await PUT(request as never);

    expect(response.status).toBe(403);
    expect(mocks.select).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
