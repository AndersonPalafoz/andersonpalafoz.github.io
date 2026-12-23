import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

const HOME_FILES = [
  "app/page.tsx",
  "components/homepage-experience.tsx",
  "components/homepage-hero.tsx",
  "components/homepage-credibility-strip.tsx",
  "components/homepage-offer-strip.tsx",
  "components/homepage-content-highlights.tsx",
];

describe("contrato da home (regras do Anderson)", () => {
  const home = HOME_FILES.map(read).join("\n");

  it("sem valores na home: preços só nas páginas próprias", () => {
    expect(home).not.toContain("R$");
    expect(home).toContain("Os valores ficam na página de planos");
  });

  it("marca Anderson Palafoz / Professor de Inglês, sem universos proibidos", () => {
    expect(home).toContain("Anderson Palafoz · Professor de Inglês");
    for (const forbidden of ["AndersonEdu", "Luna", "Thalita", "Bienal", "Bíblia", "depoimento"]) {
      expect(home).not.toContain(forbidden);
    }
    expect(home.toLowerCase()).not.toMatch(/\bjogos?\b/);
  });

  it("voz concreta: UFBA, Salvador, A1–B2 e frase da bio", () => {
    expect(home).toContain("licenciado pela UFBA");
    expect(home).toContain("em Salvador");
    expect(home).toContain("do A1 ao B2");
    expect(home).toContain("Quer ser meu aluno? Fale comigo!");
  });

  it("experimental online gratuita de ~30 min e WhatsApp certo", () => {
    expect(home).toContain("Agende uma aula experimental gratuita");
    expect(home).toContain("cerca de 30 min");
    expect(home).toContain("cerca de 30 minutos");
    // Número vem de lib/contact (fonte única), exibido na home.
    expect(read("lib/contact.ts")).toContain("5571991222257");
    expect(home).toContain("CONTACT_PHONE_DISPLAY");
    expect(home).toContain("CONTACT_WHATSAPP_TRIAL_URL");
  });

  it("indisponível terças e sábados nos cursos próprios", () => {
    expect(home).toContain("não atendo terças e sábados");
  });

  it("objetivos linkam para as páginas próprias", () => {
    for (const slug of [
      "trabalho-e-entrevista",
      "viagem-e-conversacao",
      "jovens-e-reforco-escolar",
      "comecar-do-zero",
    ]) {
      expect(home).toContain(`"/objetivos/${slug}"`);
    }
  });

  it("fonte mínima de 16px e sem imagem pesada embutida", () => {
    expect(home).not.toMatch(/text-(xs|sm)\b/);
    expect(home).not.toContain("data:image");
  });

  it("paleta da logo: vermelho #B5121B e azul-marinho #0B1F3A", () => {
    expect(home).toContain("#B5121B");
    expect(home).toContain("#0B1F3A");
  });
});
