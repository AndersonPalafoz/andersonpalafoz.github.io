import { beforeEach, describe, expect, it, vi } from "vitest";

const chainCalls: string[] = [];
const limitMock = vi.fn(async () => [{ courseId: 3, attempt: { id: 1, status: "submitted" } }]);

vi.mock("@/lib/db", () => ({
  db: {
    select: vi.fn(() => {
      chainCalls.push("select");
      const chain: Record<string, unknown> = {};
      for (const step of ["from", "innerJoin", "where", "orderBy"]) {
        chain[step] = vi.fn(() => {
          chainCalls.push(step);
          return chain;
        });
      }
      chain.limit = vi.fn((value: number) => {
        chainCalls.push(`limit:${value}`);
        return limitMock();
      });
      return chain;
    }),
    query: {},
  },
}));
vi.mock("@/lib/admin-auth", () => ({
  requireTeacherOrAdmin: vi.fn(),
  canManageCourse: vi.fn(async () => true),
}));
vi.mock("@/lib/course-access", () => ({ getTeacherManagedCourseIds: vi.fn() }));
vi.mock("@/lib/contact-rate-limit", () => ({ allowLimitedRequest: vi.fn(async () => true) }));

import { db } from "@/lib/db";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { GET } from "./route";

const sessionMock = requireTeacherOrAdmin as unknown as ReturnType<typeof vi.fn>;
const managedMock = getTeacherManagedCourseIds as unknown as ReturnType<typeof vi.fn>;
const selectMock = db.select as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  chainCalls.length = 0;
  limitMock.mockResolvedValue([{ courseId: 3, attempt: { id: 1, status: "submitted" } }]);
});

describe("GET /api/professor/writing — escopo antes do limite (item 4)", () => {
  it("professor sem curso vinculado recebe fila vazia sem consultar entregas", async () => {
    sessionMock.mockResolvedValue({ user: { id: 7, role: "professor" } });
    managedMock.mockResolvedValue([]);
    const response = await GET();
    await expect(response.json()).resolves.toEqual({ queue: [] });
    expect(selectMock).not.toHaveBeenCalled();
  });

  it("filtra pelo escopo no WHERE antes do limit(200)", async () => {
    sessionMock.mockResolvedValue({ user: { id: 7, role: "professor" } });
    managedMock.mockResolvedValue([3]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(managedMock).toHaveBeenCalledWith(7);
    expect(chainCalls.indexOf("where")).toBeGreaterThan(-1);
    expect(chainCalls.indexOf("where")).toBeLessThan(chainCalls.indexOf("limit:200"));
  });

  it("admin não passa pelo filtro de vínculo", async () => {
    sessionMock.mockResolvedValue({ user: { id: 1, role: "admin" } });
    const response = await GET();
    expect(response.status).toBe(200);
    expect(managedMock).not.toHaveBeenCalled();
  });
});
