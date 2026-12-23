import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("melhorias inspiradas em benchmark (professores e cursos de inglês)", () => {
  it("home segmenta por objetivo sem inventar serviço novo", () => {
    const hero = read("../components/homepage-experience.tsx");
    expect(hero).toContain("Para qual objetivo?");
    expect(hero).toContain("Trabalho e entrevista");
    expect(hero).toContain("Viagem e conversação");
    expect(hero).toContain("Jovens e reforço escolar");
    expect(hero).toContain("Começar do zero");
  });

  it("planos compara os três formatos e lista o que está incluído", () => {
    const planos = read("./planos/page.tsx");
    expect(planos).toContain("Qual formato combina com você?");
    expect(planos).toContain("Comparativo entre individual online, individual presencial e turma online");
    expect(planos).toContain("Incluído em todos os formatos");
    expect(planos).toContain('href="/verificar"');
    expect(planos).toContain("não certificação oficial de proficiência");
  });

  it("faq responde objeções comuns sem promessa de fluência", () => {
    const faq = read("./faq/page.tsx");
    expect(faq).toContain("Em quanto tempo fico fluente?");
    expect(faq).toContain("Não prometo fluência em prazo fechado");
    expect(faq).toContain("Preciso comprar um livro didático para acompanhar?");
    expect(faq).toContain("A aula online precisa instalar algum programa?");
    expect(faq).toContain("Adolescente pode estudar com você?");
    expect(faq).toContain("Sou iniciante do zero. Consigo acompanhar?");
  });

  it("schema publica credencial já real, sem valores na home nem avaliação inventada", () => {
    const layout = read("./layout.tsx");
    const seo = read("../lib/seo.ts");
    expect(layout).not.toContain("makesOffer");
    expect(layout).not.toContain("R$");
    expect(seo).toContain("Universidade Federal da Bahia (UFBA)");
    expect(layout).not.toContain("aggregateRating");
  });
});
