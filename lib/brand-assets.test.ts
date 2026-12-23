import { describe, expect, it } from "vitest";
import { BRAND_ASSET_URLS, BRAND_LOGO_OPTIONS } from "@/lib/brand-assets";

describe("ativos oficiais da marca", () => {
  it("mantém as variações oficiais na rota pública da marca", () => {
    expect(BRAND_ASSET_URLS.horizontal).toBe("/api/brand/logo-horizontal-v3.png");
    expect(BRAND_ASSET_URLS.vertical).toBe("/api/brand/logo-principal-v3.png");
    expect(BRAND_ASSET_URLS.principal).toBe("/api/brand/logo-principal-v3.png");
    expect(BRAND_ASSET_URLS.monochrome).toBe("/api/brand/logo-monocromatica-v2.png");
    expect(BRAND_ASSET_URLS.faviconLight).toBe("/api/brand/favicon-v3.png");
    expect(BRAND_ASSET_URLS.faviconDark).toBe("/api/brand/favicon-v3.png");
    expect(BRAND_ASSET_URLS.compact).toBe("/api/brand/logo-compacta-v3.png");
    expect(BRAND_ASSET_URLS.symbol).toBe("/api/brand/logo-icone-azul-v3.png");
    expect(BRAND_ASSET_URLS.iconPWhiteRed).toBe("/api/brand/logo-icone-p-branco-vermelho-v2.png");
    expect(BRAND_ASSET_URLS.faviconIco).toBe("/api/brand/favicon-v3.ico");
  });

  it("expõe opções nomeadas apontando para ativos públicos", () => {
    expect(BRAND_LOGO_OPTIONS).toHaveLength(8);
    expect(BRAND_LOGO_OPTIONS.every(option => option.url.startsWith("/"))).toBe(true);
    expect(BRAND_LOGO_OPTIONS.every(option => !option.url.includes("/home/"))).toBe(true);
  });
});
