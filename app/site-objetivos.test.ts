import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { OBJECTIVES } from "@/lib/objectives";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

const SLUGS = [
  "trabalho-e-entrevista",
  "viagem-e-conversacao",
  "jovens-e-reforco-escolar",
  "comecar-do-zero",
];

describe("páginas próprias por objetivo", () => {
  it("existem as quatro páginas, com SEO próprio via publicMetadata", () => {
    expect(OBJECTIVES.map((objective) => objective.slug)).toEqual(SLUGS);
    for (const slug of SLUGS) {
      const page = read(`./objetivos/${slug}/page.tsx`);
      expect(page).toContain("publicMetadata");
      expect(page).toContain(`path: "/objetivos/${slug}"`);
      expect(page).toContain("Anderson Palafoz");
    }
    const titles = OBJECTIVES.map((objective) => objective.metadataTitle);
    expect(new Set(titles).size).toBe(4);
    const descriptions = OBJECTIVES.map((objective) => objective.metadataDescription);
    expect(new Set(descriptions).size).toBe(4);
  });

  it("/cursos linka cada objetivo; home clean não lista objetivos", () => {
    const hero = read("../components/homepage-experience.tsx");
    const cursos = read("./cursos/page.tsx");
    for (const slug of SLUGS) {
      expect(hero).not.toContain(`"/objetivos/${slug}"`);
      expect(cursos).toContain(`href: "/objetivos/${slug}"`);
    }
  });

  it("sitemap inclui as quatro rotas públicas", () => {
    const sitemap = read("./sitemap.ts");
    for (const slug of SLUGS) {
      expect(sitemap).toContain(`path: "/objetivos/${slug}"`);
    }
  });

  it("usa só fatos publicados: preços, experimental, certificado e dias", () => {
    const component = read("../components/objective-page.tsx");
    expect(component).toContain('price: "R$ 75"');
    expect(component).toContain('price: "R$ 100"');
    expect(component).toContain('price: "R$ 450"');
    expect(component).toContain("no máximo 8 alunos");
    expect(component).toContain("cerca de 30 minutos");
    expect(component).toContain("não é certificação oficial de proficiência");
    expect(component).toContain("não atendo terças e sábados");
    expect(component).toContain('href="/teste-de-nivel"');
    expect(component).toContain("Anderson Palafoz / Professor de Inglês");
    // Schema só com fatos reais, sem avaliação inventada.
    expect(component).toContain("breadcrumbSchema");
    expect(component).toContain('"@type": "Service"');
    expect(component).not.toContain("aggregateRating");
    expect(component).not.toContain("review");
  });

  it("CTA de WhatsApp rastreado por objetivo, sem dado pessoal", () => {
    const component = read("../components/objective-page.tsx");
    expect(component).toContain("TrackedWhatsAppLink");
    expect(component).toContain("`objetivo-${objective.slug}`");
    expect(component).toContain('action="experimental"');
    for (const objective of OBJECTIVES) {
      expect(objective.whatsappMessage).toContain("experimental gratuita");
      expect(objective.whatsappMessage).not.toMatch(/\d{3}\.\d{3}|\d{11}|@/);
    }
  });

  it("sem marca errada, sem família/jogos, sem promessa de fluência ou prazo", () => {
    const sources = [
      read("../lib/objectives.ts"),
      read("../components/objective-page.tsx"),
      ...SLUGS.map((slug) => read(`./objetivos/${slug}/page.tsx`)),
    ].join("\n");
    for (const forbidden of ["AndersonEdu", "Luna", "Thalita", "Bienal", "Bíblia", "jogos", "depoimento"]) {
      expect(sources).not.toContain(forbidden);
    }
    expect(sources).not.toMatch(/fluente em|fluência em|garantimos|garantia de resultado/i);
    // Corpo de texto nunca abaixo de 16px nas páginas novas.
    expect(sources).not.toMatch(/text-(xs|sm)\b/);
  });
});
