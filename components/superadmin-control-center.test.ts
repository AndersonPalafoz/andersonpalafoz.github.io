import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./superadmin-control-center.tsx", import.meta.url), "utf8");

describe("centro de controle do superadmin", () => {
  it("direciona somente para controles financeiros e auditoria, sem CMS", () => {
    expect(source).not.toContain('href: "/admin/cms"');
    expect(source).toContain('href: "/admin/cupons"');
    expect(source).toContain('href: "/admin/auditoria"');
    expect(source).toContain("Camada exclusiva");
  });
});
