import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("external class authorization contract", () => {
  it("uses the external class primary key for ownership checks", () => {
    const source = readFileSync(resolve(process.cwd(), "lib/admin-auth.ts"), "utf8");
    expect(source).toContain("where: eq(externalClasses.id, classId)");
    expect(source).toContain("extClass.teacherId === dbUser.id");
    // O papel de admin é reconhecido pelo papel no banco (helper isDbAdmin),
    // nunca pela comparação com o papel da sessão ou por e-mail.
    expect(source).toContain("dbUser.role === \"admin\"");
    expect(source).toContain("isDbAdmin");
  });

  it("keeps administrative and teaching scopes separate", () => {
    const source = readFileSync(resolve(process.cwd(), "lib/admin-auth.ts"), "utf8");
    const adminBlock = source.slice(source.indexOf("export async function requireAdmin"), source.indexOf("export async function requireSuperAdmin"));
    const teachingBlock = source.slice(source.indexOf("export async function requireTeacherOrAdmin"), source.indexOf("/**"));
    expect(adminBlock).not.toContain('role === "professor"');
    expect(teachingBlock).toContain('["admin", "super_admin", "professor"]');
    expect(source).toContain("getAuthorizedSession");
    expect(source).toContain('user.approvalStatus !== "approved"');
    expect(source).toContain("user.deletedAt");
    expect(source).toContain("canManageCourse");
    expect(source).toContain("canManageExternalClass");
  });
});
