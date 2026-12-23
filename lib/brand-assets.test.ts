import { describe, expect, it } from "vitest";
import { BRAND_ASSET_DIMENSIONS, BRAND_ASSET_URLS, BRAND_LOGO_OPTIONS } from "@/lib/brand-assets";
import { base64 as horizontalBase64 } from "@/lib/brand-data/logo-horizontal-v5";
import { base64 as principalBase64 } from "@/lib/brand-data/logo-principal-v5";
import { base64 as compactBase64 } from "@/lib/brand-data/logo-compacta-v5";
import { base64 as compactOutlineBase64 } from "@/lib/brand-data/logo-compacta-contorno-v6";
import { base64 as horizontalOutlineBase64 } from "@/lib/brand-data/logo-horizontal-contorno-v6";
import { base64 as iconBlueBase64 } from "@/lib/brand-data/logo-icone-azul-v3";
import { base64 as faviconBase64 } from "@/lib/brand-data/favicon-v3";
import { base64 as appleTouchBase64 } from "@/lib/brand-data/apple-touch-icon-v3";

describe("ativos oficiais da marca", () => {
  it("mantém as variações oficiais na rota pública da marca", () => {
    expect(BRAND_ASSET_URLS.horizontal).toBe("/api/brand/logo-horizontal-v5.png");
    expect(BRAND_ASSET_URLS.vertical).toBe("/api/brand/logo-principal-v5.png");
    expect(BRAND_ASSET_URLS.principal).toBe("/api/brand/logo-principal-v5.png");
    expect(BRAND_ASSET_URLS.monochrome).toBe("/api/brand/logo-monocromatica-v2.png");
    expect(BRAND_ASSET_URLS.faviconLight).toBe("/api/brand/favicon-v4.png");
    expect(BRAND_ASSET_URLS.faviconDark).toBe("/api/brand/favicon-v4.png");
    expect(BRAND_ASSET_URLS.compact).toBe("/api/brand/logo-compacta-v5.png");
    expect(BRAND_ASSET_URLS.compactOutline).toBe("/api/brand/logo-compacta-contorno-v6.png");
    expect(BRAND_ASSET_URLS.horizontalOutline).toBe("/api/brand/logo-horizontal-contorno-v6.png");
    expect(BRAND_ASSET_URLS.iconOutline).toBe("/api/brand/logo-icone-contorno-v1.png");
    expect(BRAND_ASSET_URLS.symbol).toBe("/api/brand/logo-icone-azul-v4.png");
    expect(BRAND_ASSET_URLS.iconPWhiteRed).toBe("/api/brand/logo-icone-p-branco-vermelho-v2.png");
    expect(BRAND_ASSET_URLS.faviconIco).toBe("/api/brand/favicon-v4.ico");
  });

  it("expõe opções nomeadas apontando para ativos públicos", () => {
    expect(BRAND_LOGO_OPTIONS).toHaveLength(8);
    expect(BRAND_LOGO_OPTIONS.every(option => option.url.startsWith("/"))).toBe(true);
    expect(BRAND_LOGO_OPTIONS.every(option => !option.url.includes("/home/"))).toBe(true);
  });
});


function pngDimensions(base64: string) {
  const bytes = Buffer.from(base64, "base64");
  // Assinatura PNG + IHDR: largura/altura em big-endian nos bytes 16..24.
  expect(bytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe("recorte da logo (dimensões declaradas x arquivo real)", () => {
  it("dimensões declaradas batem com o PNG servido, com margem do recorte", () => {
    expect(pngDimensions(horizontalBase64)).toEqual(BRAND_ASSET_DIMENSIONS.horizontal);
    expect(pngDimensions(principalBase64)).toEqual(BRAND_ASSET_DIMENSIONS.principal);
    expect(pngDimensions(compactBase64)).toEqual(BRAND_ASSET_DIMENSIONS.compact);
    // Centros vazados + contorno branco fora e nos centros: mesmo recorte.
    expect(pngDimensions(compactOutlineBase64)).toEqual(BRAND_ASSET_DIMENSIONS.compact);
    expect(pngDimensions(horizontalOutlineBase64)).toEqual(BRAND_ASSET_DIMENSIONS.horizontal);
    expect(pngDimensions(iconBlueBase64)).toEqual(BRAND_ASSET_DIMENSIONS.iconBlue);
    expect(pngDimensions(faviconBase64)).toEqual(BRAND_ASSET_DIMENSIONS.favicon);
    expect(pngDimensions(appleTouchBase64)).toEqual(BRAND_ASSET_DIMENSIONS.appleTouchIcon);
  });
});
