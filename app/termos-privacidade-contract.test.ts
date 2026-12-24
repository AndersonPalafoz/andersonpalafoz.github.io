import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const termos = read("app/termos/page.tsx");
const privacidade = read("app/politica-privacidade/page.tsx");

describe("termos e privacidade completos, marca e sem dado inventado", () => {
  it("marca Anderson Palafoz, Professor de Inglês, nas duas páginas", () => {
    for (const pagina of [termos, privacidade]) {
      expect(pagina).toContain("Anderson Palafoz");
      expect(pagina).toContain("Professor de Inglês");
      expect(pagina).not.toContain("AndersonEdu");
      expect(pagina).not.toContain("CNPJ");
    }
  });

  it("termos cobrem Stripe, Pix, cartão, conta, plataforma e menores", () => {
    expect(termos).toContain("Stripe");
    expect(termos).toContain("Pix");
    expect(termos).toContain("cartão de crédito");
    expect(termos).toContain("não são recebidos nem guardados neste site");
    expect(termos).toContain("Conta e área do aluno");
    expect(termos).toContain("Uso aceitável da plataforma");
    expect(termos).toContain("Alunos menores de idade");
    expect(termos).toContain("responsável legal");
    expect(termos).toContain("gravações de Speaking");
  });

  it("privacidade cobre speaking, retenção, exportação, exclusão e direitos", () => {
    expect(privacidade).toContain("Gravações de áudio (Speaking)");
    expect(privacidade).toContain("links temporários que expiram");
    expect(privacidade).toContain("Exportar meus dados");
    expect(privacidade).toContain("solicitar a exclusão da conta");
    expect(privacidade).toContain("não apaga a conta na hora");
    expect(privacidade).toContain("retenção");
    expect(privacidade).toContain("Ainda não há um prazo único e definitivo de retenção");
    expect(privacidade).toContain("ANPD");
  });

  it("privacidade cobre cookies, analytics, menores e APIs opt-in", () => {
    expect(privacidade).toContain("Vercel Web Analytics");
    expect(privacidade).toContain("Não usamos cookies de publicidade");
    expect(privacidade).toContain("Crianças, adolescentes e o responsável legal");
    expect(privacidade).toContain("LanguageTool");
    expect(privacidade).toContain("desligada por padrão");
    expect(privacidade).toContain("nada do Google carrega até você tocar");
    expect(privacidade).toContain("CPF");
    expect(privacidade).toContain("campo opcional");
  });
});
