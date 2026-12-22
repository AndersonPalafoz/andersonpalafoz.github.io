import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { publicMetadata, breadcrumbSchema } from "@/lib/seo";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("melhorias que não dependem de Anderson", () => {
  it("publicMetadata gera canonical, OpenGraph e Twitter da página", () => {
    const metadata = publicMetadata({ title: "Planos | Anderson Palafoz", description: "Preços claros.", path: "/planos" });
    expect(metadata.alternates?.canonical).toBe("/planos");
    expect(metadata.openGraph).toMatchObject({ url: "/planos", title: "Planos | Anderson Palafoz", locale: "pt_BR" });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", title: "Planos | Anderson Palafoz" });
  });

  it("breadcrumbSchema numera itens com URL absoluta", () => {
    const schema = breadcrumbSchema([{ name: "Blog", path: "/blog" }, { name: "Artigo", path: "/blog/x" }]);
    expect(schema.itemListElement[1]).toMatchObject({ position: 2, item: "https://andersonpalafoz.vercel.app/blog/x" });
  });

  it("páginas públicas usam publicMetadata e blog tem BlogPosting", () => {
    for (const page of ["app/sobre/page.tsx", "app/planos/page.tsx", "app/cursos/page.tsx", "app/blog/page.tsx", "app/faq/page.tsx", "app/contato/page.tsx", "app/teste-de-nivel/page.tsx", "app/materiais/layout.tsx"]) {
      expect(read(page)).toContain("publicMetadata({");
    }
    expect(read("app/blog/[slug]/layout.tsx")).toContain('"BlogPosting"');
    expect(read("app/blog/[slug]/layout.tsx")).not.toContain("aggregateRating");
  });

  it("redirects antigos são permanentes no config, sem páginas de redirect", () => {
    const config = read("next.config.ts");
    expect(config).toContain('{ source: "/aulas", destination: "/cursos", permanent: true }');
    expect(config).toContain('{ source: "/privacidade", destination: "/politica-privacidade", permanent: true }');
    expect(existsSync(join(process.cwd(), "app/aulas/page.tsx"))).toBe(false);
    expect(existsSync(join(process.cwd(), "app/privacidade/page.tsx"))).toBe(false);
  });

  it("funil mede WhatsApp sem dados pessoais e planos tem dúvidas rápidas", () => {
    const tracked = read("components/tracked-whatsapp-link.tsx");
    expect(tracked).toContain('track("whatsapp_click", { placement, action })');
    for (const page of ["app/planos/page.tsx", "app/cursos/page.tsx", "app/contato/page.tsx", "components/footer.tsx", "components/materiais-vitrine.tsx"]) {
      expect(read(page)).toContain("TrackedWhatsAppLink");
    }
    expect(read("app/planos/page.tsx")).toContain("Dúvidas rápidas");
    expect(read("components/level-test-quiz.tsx")).toContain("level_test_next_step");
  });

  it("sitemap deduplica e não fixa lastModified antigo", () => {
    const sitemap = read("app/sitemap.ts");
    expect(sitemap).toContain("new Map(entries.map");
    expect(sitemap).not.toContain('lastModified: "2026-12-21"');
  });
});
