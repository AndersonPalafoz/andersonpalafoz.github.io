import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STATIC_ARTICLES } from "./blog-static-post";
import { stripMarkdown } from "./blog-text";

const slug = "classroom-commands-comandos-sala-de-aula-ingles";
const article = STATIC_ARTICLES.find((item) => item.slug === slug);

describe("blog: classroom commands", () => {
  it("publica artigo SEO com nome simples e CEFR secundário", () => {
    expect(article).toBeDefined();
    expect(article?.title).toContain("Classroom commands");
    expect(article?.title).toContain("comandos de sala de aula em inglês");
    expect(article?.level).toBe("Básico 1 (A1)");
    expect(article?.published).toBeInstanceOf(Date);
    const description = stripMarkdown(article?.content ?? "").slice(0, 160);
    expect(description).toContain("Classroom commands");
    expect(description).toContain("comandos de sala de aula em inglês");
  });

  it("traz uso do dia a dia, contrastes globais e inglês brasileiro sem hierarquia", () => {
    const content = article?.content ?? "";
    for (const phrase of [
      "Open your book to page ten.",
      "Work in pairs.",
      "Can you repeat that, please?",
      "hand in",
      "turn in",
      "rubber",
      "eraser",
      "inglês brasileiro",
      "pronúncia inteligível",
      "Gabarito:",
    ]) {
      expect(content).toContain(phrase);
    }
    expect(content).not.toMatch(/fale como (um )?nativo|imite o nativo|inglês correto é o americano/i);
  });

  it("usa imagem de apoio própria com alt, crédito e arquivo no site", () => {
    const content = article?.content ?? "";
    expect(content).toContain("![Balões de fala com os comandos");
    expect(content).toContain("/imagens-aprendizagem/classroom-commands.svg");
    expect(content).toContain("diagrama original de Anderson Palafoz, obra própria");
    const imagePath = new URL("../public/imagens-aprendizagem/classroom-commands.svg", import.meta.url);
    expect(existsSync(imagePath)).toBe(true);
    const svg = readFileSync(imagePath, "utf8");
    expect(svg).toContain("Open your book.");
    expect(svg).toContain("Brazilian English, understood around the world.");
  });

  it("capa editorial usa comando real do artigo", () => {
    const cover = readFileSync(new URL("../components/blog-cover.tsx", import.meta.url), "utf8");
    expect(cover).toContain(`"${slug}"`);
    expect(cover).toContain('headline: "Open your book."');
    expect(cover).toContain('support: "Listen · Repeat · Work in pairs"');
  });
});
