import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("decisões técnicas seguras (23/12/2026)", () => {
  it("legado client/ removido e components.json aponta para o CSS real", () => {
    expect(existsSync(join(process.cwd(), "client"))).toBe(false);
    expect(read("components.json")).toContain('"css": "app/globals.css"');
  });

  it("CSP é somente Report-Only, sem bloquear Stripe/Google/YouTube/fontes/imagens", () => {
    const config = read("next.config.ts");
    expect(config).toContain("Content-Security-Policy-Report-Only");
    expect(config).not.toContain('{ key: "Content-Security-Policy",');
    for (const directive of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      "form-action 'self' https://checkout.stripe.com",
      "https://js.stripe.com",
      "https://hooks.stripe.com",
      "https://www.youtube.com",
      "https://fonts.googleapis.com",
      "https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https: wss:",
      "worker-src 'self' blob:",
    ]) {
      expect(config).toContain(directive);
    }
  });

  it("certificados, reviews e anotações paginam 20/página no componente único", () => {
    const surfaces: Array<[string, string]> = [
      ["components/certificate-issued-list.tsx", "certificados"],
      ["components/student-certificates-gallery.tsx", "certificados"],
      ["app/admin/reviews/page.tsx", "avaliações e comentários"],
      ["app/admin/anotacoes/page.tsx", "anotações"],
      ["app/dashboard/anotacoes/page.tsx", "anotações"],
    ];
    for (const [file, label] of surfaces) {
      const source = read(file);
      expect(source).toContain("useListPagination(");
      expect(source).toContain(", 20,");
      expect(source).toContain(`itemLabel="${label}"`);
      expect(source).toContain("pagination.pageItems.map");
    }
    // Alvo de toque ≥44px e fonte ≥16px no componente único.
    const pagination = read("components/list-pagination.tsx");
    expect(pagination).toContain("min-h-11");
    expect(pagination).toContain("text-base");
    expect(pagination).not.toContain("text-sm");
  });
});
