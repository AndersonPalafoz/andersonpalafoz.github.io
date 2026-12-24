import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ENGLISH_LEVELS } from "@/lib/levels";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("páginas Salvador e níveis", () => {
  it("existem com SEO próprio e entram no sitemap", () => {
    const salvador = read("./salvador/page.tsx");
    const niveis = read("./niveis/page.tsx");
    const sitemap = read("./sitemap.ts");

    expect(salvador).toContain("publicMetadata");
    expect(salvador).toContain('path: "/salvador"');
    expect(niveis).toContain("publicMetadata");
    expect(niveis).toContain('path: "/niveis"');
    expect(sitemap).toContain('path: "/salvador"');
    expect(sitemap).toContain('path: "/niveis"');
  });

  it("níveis são A1, A2, B1 e B2, sem promessa de prazo", () => {
    expect(ENGLISH_LEVELS.map((level) => level.code)).toEqual(["A1", "A2", "B1", "B2"]);
    for (const level of ENGLISH_LEVELS) {
      expect(level.canDo.length).toBeGreaterThanOrEqual(4);
      expect(level.focus.length).toBeGreaterThanOrEqual(3);
    }
    const sources = [read("../lib/levels.ts"), read("./niveis/page.tsx")].join("\n");
    expect(sources).toContain("Não prometo resultado em prazo fechado");
    expect(sources).toContain("não é certificação oficial de proficiência");
    expect(sources).not.toMatch(/fluente em \d|fluência em \d|garantimos|garantia de resultado/i);
  });

  it("Salvador usa só fatos publicados, sem endereço ou lista inventada de bairros", () => {
    const salvador = read("./salvador/page.tsx");
    expect(salvador).toContain("residência do aluno, em Salvador");
    expect(salvador).toContain("Bairro e deslocamento confirmados antes de fechar");
    expect(salvador).toContain("R$ 100");
    expect(salvador).toContain("R$ 75");
    expect(salvador).toContain("R$ 450");
    expect(salvador).toContain("no máximo 8 alunos");
    expect(salvador).toContain("não atendo terças e sábados");
    expect(salvador).toContain("experimental é online, gratuita e dura cerca de 30 minutos");
    expect(salvador).toContain('placement="salvador"');
    expect(salvador).not.toContain("aggregateRating");
    expect(salvador).not.toContain("review");
  });

  it("cursos, planos, teste e rodapé linkam as páginas novas; home clean não", () => {
    expect(read("../components/homepage-experience.tsx")).not.toContain('href="/niveis"');
    expect(read("../components/homepage-experience.tsx")).not.toContain('href="/salvador"');
    expect(read("./cursos/page.tsx")).toContain('href="/niveis"');
    expect(read("./cursos/page.tsx")).toContain('href="/salvador"');
    expect(read("./planos/page.tsx")).toContain('href="/salvador"');
    expect(read("./teste-de-nivel/page.tsx")).toContain('href="/niveis"');
    expect(read("../components/footer.tsx")).toContain('"/niveis"');
    expect(read("../components/footer.tsx")).toContain('"/salvador"');
  });

  it("redirects curtos apontam para as páginas canônicas", () => {
    const config = read("../next.config.ts");
    expect(config).toContain('{ source: "/aulas-de-ingles-salvador", destination: "/salvador", permanent: true }');
    expect(config).toContain('{ source: "/niveis-de-ingles", destination: "/niveis", permanent: true }');
  });

  it("sem marca errada, família, jogos ou texto abaixo de 16px nas páginas novas", () => {
    const sources = [
      read("./salvador/page.tsx"),
      read("./niveis/page.tsx"),
      read("../lib/levels.ts"),
    ].join("\n");
    for (const forbidden of ["AndersonEdu", "Luna", "Thalita", "Bienal", "Bíblia", "jogos", "depoimento"]) {
      expect(sources).not.toContain(forbidden);
    }
    expect(sources).not.toMatch(/text-(xs|sm)\b/);
  });
});
