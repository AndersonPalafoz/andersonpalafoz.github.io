import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({
  requireTeacherOrAdmin: vi.fn(),
  canManageCourse: vi.fn(),
}));
vi.mock("@/lib/course-access", () => ({ getTeacherManagedCourseIds: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { select: vi.fn() } }));
vi.mock("@/lib/lifecycle-archive", () => ({ getArchivedIds: vi.fn(async () => new Set()) }));

import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { db } from "@/lib/db";
import { GET } from "./route";

// Auditoria A2: GET de atividades (com metadata/gabarito) escopado —
// professor só os cursos que gerencia por vínculo explícito.
const sessionMock = requireTeacherOrAdmin as unknown as ReturnType<typeof vi.fn>;
const managedMock = getTeacherManagedCourseIds as unknown as ReturnType<typeof vi.fn>;
const selectMock = db.select as unknown as ReturnType<typeof vi.fn>;

function mockSelectChain(rows: unknown[]) {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.from = vi.fn(() => chain);
  chain.innerJoin = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.orderBy = vi.fn(() => Promise.resolve(rows));
  selectMock.mockReturnValue(chain);
  return chain;
}

beforeEach(() => {
  sessionMock.mockReset();
  managedMock.mockReset().mockResolvedValue([]);
  selectMock.mockReset();
});

describe("GET /api/admin/activities (A2)", () => {
  it("professor sem vínculo recebe lista vazia e nem consulta atividades", async () => {
    sessionMock.mockResolvedValue({ user: { id: 7, role: "professor", email: "prof@exemplo.invalid" } });
    const response = await GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ activities: [] });
    expect(selectMock).not.toHaveBeenCalled();
  });

  it("professor com vínculo consulta filtrando pelos cursos gerenciados", async () => {
    sessionMock.mockResolvedValue({ user: { id: 7, role: "professor", email: "prof@exemplo.invalid" } });
    managedMock.mockResolvedValue([3]);
    const chain = mockSelectChain([{ id: 5, courseId: 3, metadata: { listening: {} } }]);
    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.activities).toHaveLength(1);
    expect(chain.where).toHaveBeenCalledTimes(1);
    expect(managedMock).toHaveBeenCalledWith(7);
  });

  it("admin lista tudo, sem filtro de vínculo", async () => {
    sessionMock.mockResolvedValue({ user: { id: 1, role: "admin", email: "admin@exemplo.invalid" } });
    const chain = mockSelectChain([{ id: 5, courseId: 3 }, { id: 6, courseId: 99 }]);
    const response = await GET();
    const body = await response.json();
    expect(body.activities).toHaveLength(2);
    expect(chain.where).not.toHaveBeenCalled();
    expect(managedMock).not.toHaveBeenCalled();
  });

  it("sem sessão, 401", async () => {
    sessionMock.mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(401);
  });
});
