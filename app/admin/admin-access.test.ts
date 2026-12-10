import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const proxy = readFileSync(resolve(root, "proxy.ts"), "utf8");
const cmsApi = readFileSync(resolve(root, "app/api/admin/cms/route.ts"), "utf8");
const couponsApi = readFileSync(resolve(root, "app/api/admin/coupons/route.ts"), "utf8");

describe("administração das subpáginas administrativas", () => {
  it("protege os painéis administrativo e docente pelo papel do token (banco)", () => {
    // O proxy não delega mais a `lib/role-capabilities.ts` (que concedia
    // super-admin só pelo e-mail): o papel vem do token JWT, preenchido
    // exclusivamente a partir do banco, e é checado por helpers locais.
    expect(proxy).toContain("hasAdminRole");
    expect(proxy).toContain("hasProfessorRole");
    expect(proxy).toContain('role === "admin"');
    // Nenhum import de role-capabilities (a menção no comentário do
    // proxy é só documentação do motivo da remoção).
    expect(proxy).not.toMatch(/import[^;]*role-capabilities/);
    expect(proxy).not.toContain("canAccessAdminPortal");
    expect(proxy).not.toContain("canAccessProfessorPortal");
  });

  it("mantém CMS e operações de cupom restritos ao superadmin", () => {
    expect(cmsApi).toContain("requireSuperAdmin");
    expect(couponsApi).toContain("requireSuperAdminUser");
  });
});
