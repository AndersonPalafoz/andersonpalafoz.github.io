import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

describe("rotina semanal do site com gate de aprovação", () => {
  it("documenta gate, checklist gratuito e itens do Anderson", () => {
    const rotina = read("docs/rotina-semanal-site.md");
    expect(rotina).toContain("Nada publica sem aprovação explícita de Anderson");
    expect(rotina).toContain("site-materiais-blog-semanal");
    expect(rotina).toContain("Preços conferidos **sem alterar**");
    expect(rotina).toContain("fatos já publicados no site");
    expect(rotina).toContain("Assinatura do certificado");
    expect(rotina).toContain("Perfil da Empresa no Google");
    expect(rotina).toContain("Resend/domínio");
    expect(rotina).not.toContain("AndersonEdu** (nunca");
  });

  it("proposta de temas aponta para o gate, sem prometer publicação", () => {
    const proposta = read("docs/blog-semanal-proposta.md");
    expect(proposta).toContain("docs/rotina-semanal-site.md");
    expect(proposta).toContain("nada é publicado");
    expect(proposta).not.toContain("NÃO confirmado");
  });
});
