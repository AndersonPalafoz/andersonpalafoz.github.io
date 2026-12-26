import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("decisões técnicas seguras (23/12/2026)", () => {
  it("legado client/ removido e components.json aponta para o CSS real", () => {
    expect(existsSync(join(process.cwd(), "client"))).toBe(false);
    expect(read("components.json")).toContain('"css": "app/globals.css"');
  });

  it("CSP efetiva (diretivas do Report-Only) + Report-Only estrita com coleta", () => {
    const config = read("next.config.ts");
    expect(config).toContain('key: "Content-Security-Policy",');
    expect(config).toContain("Content-Security-Policy-Report-Only");
    expect(config).toContain("connect-src 'self'");
    expect(config.match(/report-uri \/api\/csp-report/g)).toHaveLength(2);
    expect(config).toContain("Reporting-Endpoints");
    // 'unsafe-eval' só em development, nas duas políticas.
    expect(config.match(/NODE_ENV === "development" \? " 'unsafe-eval'"/g)).toHaveLength(2);
    // Lote 6: host sem uso no cliente não volta para nenhuma das políticas.
    for (const unusedHost of ["js.stripe.com", "hooks.stripe.com", "fonts.googleapis.com", "fonts.gstatic.com"]) {
      expect(config).not.toContain(unusedHost);
    }
    expect(config).not.toContain("connect-src 'self' https:");
    for (const directive of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      "form-action 'self' https://checkout.stripe.com",
      "https://www.youtube.com",
      "img-src 'self' data: blob: https:",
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

  it("redirects legados permanentes, destino real e sem cadeia", () => {
    const config = read("next.config.ts");
    expect(config).not.toContain("permanent: false");
    const redirects = [...config.matchAll(/\{ source: "([^"]+)", destination: "([^"]+)", permanent: true \}/g)]
      .map((m) => ({ source: m[1], destination: m[2] }));
    for (const [source, destination] of [
      ["/objetivos", "/cursos"],
      ["/experimental", "/aula-experimental"],
      ["/certificado", "/verificar"],
    ]) {
      expect(redirects).toContainEqual({ source, destination });
    }
    const sources = new Set(redirects.map((r) => r.source));
    for (const r of redirects) {
      const path = r.destination.split("#")[0];
      expect(sources.has(path)).toBe(false);
      // Destino pode ser rota dinâmica (ex.: /materiais/vitrine/[slug]).
      let dir = join(process.cwd(), "app");
      let routeExists = true;
      for (const segment of path.split("/").filter(Boolean)) {
        const exact = join(dir, segment);
        if (existsSync(exact)) {
          dir = exact;
          continue;
        }
        const dynamic = readdirSync(dir, { withFileTypes: true }).find(
          (entry) => entry.isDirectory() && entry.name.startsWith("["),
        );
        if (!dynamic) {
          routeExists = false;
          break;
        }
        dir = join(dir, dynamic.name);
      }
      expect(routeExists && existsSync(join(dir, "page.tsx"))).toBe(true);
    }
  });

  it("medição respeita Do Not Track e Global Privacy Control", () => {
    for (const file of ["components/privacy-aware-analytics.tsx", "components/speed-insights.tsx"]) {
      const source = read(file);
      expect(source).toContain("doNotTrack");
      expect(source).toContain("globalPrivacyControl");
    }
    expect(existsSync(join(process.cwd(), "app/api/csp-report/route.ts"))).toBe(true);
  });
});
