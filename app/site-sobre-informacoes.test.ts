import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("Sobre com informações profissionais seguras", () => {
  it("linha do tempo traz trajetória verificável sem inventar", () => {
    const sobre = read("app/sobre/page.tsx");
    for (const trecho of [
      "Iniciação científica em linguística",
      "Professor de inglês na Prepara Cursos",
      "2021–2022 — Salvador",
      "Professor de inglês no NUPEL/UFBA",
      "2021–2023 — NUPEL/UFBA",
      "Desde 2025 — SIMAL",
      "2025–2026 — PROFICI/UFBA",
      "MegaWorks — aos sábados",
      "conclusão prevista para 2027",
    ]) {
      expect(sobre).toContain(trecho);
    }
  });

  it("formação complementar e Lattes aparecem sem pós como concluída", () => {
    const sobre = read("app/sobre/page.tsx");
    for (const trecho of [
      "Formação complementar selecionada",
      "Practical Teaching Course — UFRB (48h)",
      "Capacitação de Professores de Língua Inglesa — IFBA (40h)",
      "Curso de Língua Inglesa — IFBA (400h)",
      "Extensão em Língua Francesa — UFBA (180h)",
      "LATTES_URL",
      "Currículo Lattes",
    ]) {
      expect(sobre).toContain(trecho);
    }
    expect(sobre).not.toContain("pós-graduação concluída");
  });

  it("redes profissionais ligadas e sameAs só com URLs confirmadas", () => {
    const sobre = read("app/sobre/page.tsx");
    const layout = read("app/layout.tsx") + read("lib/seo.ts");
    const footer = read("components/footer.tsx");
    for (const url of [
      "https://instagram.com/andersonpalafoz",
      "http://lattes.cnpq.br/9659285158215541",
    ]) {
      expect(layout).toContain(url);
    }
    // Anderson não usa Threads: fora do rodapé, do Sobre e do sameAs/SEO.
    expect(sobre).not.toContain("threads.net");
    expect(footer).not.toContain("threads.net");
    expect(layout).not.toContain("threads.net");
  });

  it("nenhum dado sensível ou tema descartado entra no Sobre", () => {
    const sobre = read("app/sobre/page.tsx");
    for (const proibido of ["Miles Morales", "letramento racial", "Boca do Rio", "Pau da Lima", "aggregateRating"]) {
      expect(sobre).not.toContain(proibido);
    }
  });
});
