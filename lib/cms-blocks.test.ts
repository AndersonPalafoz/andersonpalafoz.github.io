import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CMS_BLOCKS, getCmsBlockDefinition, isCmsBlockAllowed } from "./cms-blocks";

describe("registro de blocos do CMS", () => {
  it("só permite blocos que a home realmente lê", () => {
    expect(CMS_BLOCKS.map((block) => block.sectionKey)).toEqual([
      "hero_eyebrow",
      "hero_title",
      "hero_subtitle",
    ]);
    const home = readFileSync("app/page.tsx", "utf8");
    for (const block of CMS_BLOCKS) {
      expect(home).toContain(`getCmsContent("${block.pageKey}", "${block.sectionKey}"`);
      expect(block.defaultContent.trim().length).toBeGreaterThan(0);
      expect(block.defaultContent.length).toBeLessThanOrEqual(block.maxLength);
    }
  });

  it("rejeita bloco fora do registro, inclusive marca/logo", () => {
    expect(isCmsBlockAllowed("home", "hero_title")).toBe(true);
    expect(isCmsBlockAllowed("home", "hero_title_copy_1234")).toBe(false);
    expect(isCmsBlockAllowed("brand", "site_logo_url")).toBe(false);
    expect(isCmsBlockAllowed("sobre", "intro")).toBe(false);
    expect(getCmsBlockDefinition(undefined, undefined)).toBeUndefined();
  });

  it("API do CMS valida pelo registro e não duplica bloco único", () => {
    const route = readFileSync("app/api/admin/cms/route.ts", "utf8");
    expect(route).toContain("getCmsBlockDefinition(pageKey, sectionKey)");
    expect(route).toContain("não pode ser duplicado");
    expect(route).not.toContain("_copy_");
  });
});
