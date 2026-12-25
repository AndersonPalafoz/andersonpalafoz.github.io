import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieValue = vi.fn<() => string | undefined>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "ap_role_preview" && cookieValue()
        ? { value: cookieValue() }
        : undefined,
  }),
}));

import { isPreviewStudent, isStudentPreview, previewStudentUser } from "./role-preview-server";

const superadmin = { id: 1, role: "super_admin", approvalStatus: "approved", deletedAt: null };
const aluno = { id: 2, role: "user", approvalStatus: "approved", deletedAt: null };

describe("ver como aluno no servidor", () => {
  beforeEach(() => cookieValue.mockReset());

  it("sem cookie de prévia, ninguém é rebaixado", async () => {
    cookieValue.mockReturnValue(undefined);
    await expect(isStudentPreview()).resolves.toBe(false);
    await expect(previewStudentUser(superadmin)).resolves.toBe(superadmin);
  });

  it("com prévia de aluno, superadmin vira aluno sem autoria", async () => {
    cookieValue.mockReturnValue("student");
    const effective = await previewStudentUser(superadmin);
    expect(effective).toMatchObject({ id: 1, role: "user" });
    expect(isPreviewStudent(effective)).toBe(true);
  });

  it("prévia de professor/admin não rebaixa; aluno real não muda", async () => {
    cookieValue.mockReturnValue("professor");
    await expect(previewStudentUser(superadmin)).resolves.toBe(superadmin);
    cookieValue.mockReturnValue("student");
    await expect(previewStudentUser(aluno)).resolves.toBe(aluno);
    await expect(previewStudentUser(null)).resolves.toBeNull();
  });
});
