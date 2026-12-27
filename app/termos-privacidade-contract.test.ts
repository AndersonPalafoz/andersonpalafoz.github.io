import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const termos = read("app/termos/page.tsx");
const privacidade = read("app/politica-privacidade/page.tsx");
const acessibilidade = read("app/acessibilidade/page.tsx");
const footer = read("components/footer.tsx");

describe("termos e privacidade completos, marca e sem dado inventado", () => {
  it("marca Anderson Palafoz, Professor de Inglês, nas duas páginas", () => {
    for (const pagina of [termos, privacidade]) {
      expect(pagina).toContain("Anderson Palafoz");
      expect(pagina).toContain("Professor de Inglês");
      expect(pagina).not.toContain("AndersonEdu");
      // Nenhum CPF/CNPJ inventado: a palavra pode aparecer na nota de
      // transparência, mas nunca um número de documento.
      expect(pagina).not.toMatch(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/);
      expect(pagina).not.toMatch(/\d{3}\.\d{3}\.\d{3}-\d{2}/);
      expect(pagina).toContain("Anderson Bacelar Palafoz");
      expect(pagina).toContain("Salvador/BA");
      expect(pagina).toContain("71 99122-2257");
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
    expect(privacidade).not.toContain("Ainda não há um prazo único");
    expect(privacidade).toContain("Prazos máximos de retenção por categoria de dado");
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

describe("P0 CDC/LGPD: arrependimento, certificado, menor, sensíveis e acessibilidade", () => {
  it("arrependimento de 7 dias corridos é incondicional, integral e imediato", () => {
    expect(termos).toContain("art. 49 do Código de Defesa do Consumidor");
    expect(termos).toContain("Decreto nº 7.962/2013");
    expect(termos).toContain("7 dias corridos");
    expect(termos).toContain("incondicional");
    expect(termos).toContain("mesmo que alguma aula já tenha sido dada");
    expect(termos).toContain("pelo mesmo canal usado na contratação");
    expect(termos).toContain("confirmação imediata do recebimento");
    expect(termos).toContain("estorno é integral e imediato");
    expect(termos).not.toContain("com devolução integral se nenhuma aula");
  });

  it("identificação do fornecedor é transparente, sem fingir documento/endereço", () => {
    for (const pagina of [termos, privacidade]) {
      expect(pagina).toContain("regime");
      expect(pagina).toContain("contador");
      expect(pagina).toContain("constam do contrato e da cópia entregue ao aluno");
    }
    expect(termos).toContain("Não inventamos nem exibimos número ou endereço");
  });

  it("certificado é de curso livre, sem MEC/diploma/proficiência, com critérios", () => {
    expect(termos).toContain("curso livre");
    expect(termos).toContain("não tem reconhecimento do MEC");
    expect(termos).toContain("não é diploma");
    expect(termos).toContain("Critérios de emissão");
  });

  it("menor: fluxo do responsável, consentimentos separados e adulto presente sem exceção", () => {
    expect(termos).toContain("todo o fluxo é com o responsável legal");
    expect(termos).toContain("autorizações separadas do responsável");
    expect(termos).toContain("permanece no local durante toda a aula, sem exceção");
    expect(privacidade).toContain("fluxo próprio");
    expect(privacidade).toContain("art. 14 da LGPD");
    expect(privacidade).toContain("sem exceção");
  });

  it("ranking opt-out e gravação com consentimento separado nas duas páginas", () => {
    for (const pagina of [termos, privacidade]) {
      expect(pagina).toContain("opt-out");
      expect(pagina).toContain("consentimento");
      expect(pagina).toContain("separado");
    }
    expect(termos).toContain("ranking entre alunos está atualmente desligado");
    expect(termos).toContain("saída a qualquer momento (opt-out)");
    expect(privacidade).toContain("ranking entre alunos está atualmente desligado");
  });

  it("LGPD: sensíveis art. 11, retenção por categoria, canal rotulado e prazos de direitos", () => {
    expect(privacidade).toContain("art. 11");
    for (const dado of ["Saúde:", "Acessibilidade:", "Emergência:", "Endereço residencial:", "Condição social:"]) {
      expect(privacidade).toContain(dado);
    }
    expect(privacidade).toContain("Canal de privacidade");
    expect(privacidade).toContain("Privacidade/LGPD");
    expect(privacidade).toContain("em até 2 dias úteis");
    expect(privacidade).toContain("em até 15 dias corridos");
    for (const prazo of ["12 meses", "2 anos", "5 anos", "30 dias"]) {
      expect(privacidade).toContain(prazo);
    }
  });

  it("acessibilidade: declaração, canal, prazo de adaptação e link no rodapé", () => {
    expect(acessibilidade).toContain("WCAG");
    expect(acessibilidade).toContain("Canal de acessibilidade");
    expect(acessibilidade).toContain("em até 10 dias úteis");
    expect(acessibilidade).toContain("não tem custo adicional");
    expect(acessibilidade).toContain("Limitações conhecidas");
    expect(footer).toContain('["Acessibilidade", "/acessibilidade"]');
  });
});
