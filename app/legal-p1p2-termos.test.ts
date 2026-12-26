import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const termos = read("app/termos/page.tsx");
const faq = read("app/faq/page.tsx");
const planos = read("app/planos/page.tsx");
const carrinho = read("app/carrinho/page.tsx");

describe("P1/P2 legal: preço, pacote, turma e cobrança", () => {
  it("preços preservados e parcelamento só se o Stripe exibir, sem juros do professor", () => {
    for (const preco of ["R$ 75", "R$ 100", "R$ 280", "R$ 540", "R$ 370", "R$ 740", "R$ 450"]) {
      expect(planos).toContain(preco);
    }
    for (const pagina of [termos, faq, planos, carrinho]) {
      expect(pagina).toContain("Stripe exibir");
      expect(pagina).toMatch(/sem juros cobrados pelo professor|não cobr[ao] juros/);
      expect(pagina).toContain("emissor");
    }
  });

  it("sem multa/juros de mora, suspensão sem dupla cobrança e sem renovação automática", () => {
    expect(termos).toContain("não gera multa nem juros de mora");
    expect(termos).toContain("sem dupla cobrança");
    for (const pagina of [termos, faq, planos, carrinho]) {
      expect(pagina.toLowerCase()).toContain("renovação automática");
      expect(pagina).toContain("Pix Automático");
      expect(pagina).toContain("aceite separado");
      expect(pagina).toContain("cancelável");
    }
  });

  it("turma cobre no mínimo 8 aulas/mês, com reposição ou abatimento", () => {
    for (const pagina of [termos, faq, planos]) {
      expect(pagina).toContain("no mínimo 8 aulas");
      expect(pagina).toContain("abatid");
    }
    expect(termos).not.toContain("mensalidade fixa que já considera o calendário");
    expect(faq).not.toContain("mensalidade é fixa e já considera o calendário");
  });

  it("pacote 4 = 90 dias, 8 = 180 dias, proporcional e nunca perda total", () => {
    for (const pagina of [termos, faq, planos]) {
      expect(pagina).toContain("90 dias");
      expect(pagina).toContain("180 dias");
      expect(pagina).toContain("crédito proporcional");
      expect(pagina.toLowerCase()).toMatch(/nunca (há )?perda total|não perde tudo/);
    }
    expect(termos).not.toContain("valem por 6 meses");
    expect(termos).not.toContain("não geram reposição nem reembolso");
  });

  it("cupom com permanência e critério social sigiloso", () => {
    for (const pagina of [termos, faq, planos, carrinho]) {
      expect(pagina).toContain("permanência");
      expect(pagina).toContain("critério social");
      expect(pagina).toContain("sigilos");
    }
    expect(termos).toContain("sem cobrança retroativa");
  });
});

describe("P1/P2 legal: aula, certificado, imagem e reclamação", () => {
  it("videochamada WhatsApp/Google Meet e presencial com segurança", () => {
    for (const pagina of [termos, faq, planos]) {
      expect(pagina).toContain("videochamada no WhatsApp ou no Google Meet");
    }
    expect(termos).toContain("Segurança no presencial");
    expect(termos).toContain("não é divulgado a terceiros");
    expect(planos).toContain("risco à segurança");
  });

  it("certificado com verificação pública mínima e consentimento de imagem/voz/depoimento", () => {
    expect(termos).toContain("Verificação pública mínima");
    expect(termos).toContain("não exibe CPF");
    expect(termos).toContain("Imagem, voz e depoimento");
    expect(termos).toContain("consentimento prévio, específico e separado da matrícula");
    expect(termos).toContain("pode ser revogado a qualquer momento");
  });

  it("reclamação PROCON-BA/consumidor.gov.br, cobrança respeitosa, idoso e canal acessível", () => {
    for (const pagina of [termos, faq]) {
      expect(pagina).toContain("PROCON-BA");
      expect(pagina).toContain("consumidor.gov.br");
    }
    expect(termos).toContain("Cobrança, quando houver valor em aberto, é feita de forma respeitosa");
    expect(termos).toContain("atendimento à pessoa idosa");
    expect(termos).toContain("áudio ou ligação pelo WhatsApp");
  });

  it("FAQ cobre arrependimento, cancelamento e documento fiscal sem prometer NFS-e", () => {
    expect(faq).toContain("direito de arrependimento em até 7 dias corridos");
    expect(faq).toContain("cancelamento comum devolve");
    for (const pagina of [termos, faq, planos, carrinho]) {
      expect(pagina).toContain("NFS-e");
      expect(pagina).toContain("regime");
    }
    expect(faq).toContain("não prometo a emissão de NFS-e");
  });

  it("carrinho com resumo discriminado, total antes do desconto e desconto no Stripe", () => {
    expect(carrinho).toContain("Resumo discriminado");
    expect(carrinho).toContain("Total antes do desconto");
    expect(carrinho).toContain("Aplicado no Stripe, se houver código válido");
    expect(carrinho).toContain("items.map(item=>");
    expect(carrinho).not.toContain("40% na primeira mensalidade");
  });
});
