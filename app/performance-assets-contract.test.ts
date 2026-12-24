import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("performance asset contract", () => {
  it("uses system Arial without webfont downloads", () => {
    const layout = readFileSync(resolve(process.cwd(), "app/layout.tsx"), "utf8");
    const globals = readFileSync(resolve(process.cwd(), "app/globals.css"), "utf8");

    expect(layout).not.toContain("next/font/google");
    expect(globals).toContain("Arial, Helvetica, sans-serif");
    expect(globals).not.toContain("fonts.googleapis.com");
  });

  it("uses responsive Next image optimization for the public brand assets", () => {
    const home = readFileSync(resolve(process.cwd(), "components/homepage-hero.tsx"), "utf8");
    const navbar = readFileSync(resolve(process.cwd(), "components/navbar.tsx"), "utf8");
    const footer = readFileSync(resolve(process.cwd(), "components/footer.tsx"), "utf8");
    const config = readFileSync(resolve(process.cwd(), "next.config.ts"), "utf8");

    expect(home).toContain('<Image');
    expect(home).toContain('sizes="(max-width: 520px) calc(100vw - 40px), (max-width: 899px) 448px, 580px"');
    expect(navbar).toContain("priority");
    expect(footer).toContain('<Image');
    expect(config).toContain('formats: ["image/avif", "image/webp"]');
    expect(config).toContain("minimumCacheTTL: 60 * 60 * 24 * 30");
    // Teto de largura da imagem principal: nada acima de 1920.
    expect(config).not.toContain("3840");
    expect(config).not.toContain("2048");
    expect(home).toContain("preload");
  });
});
