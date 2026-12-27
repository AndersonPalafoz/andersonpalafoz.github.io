import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const planosPage = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const navbar = readFileSync(new URL("../../components/navbar.tsx", import.meta.url), "utf8");
const footer = readFileSync(new URL("../../components/footer.tsx", import.meta.url), "utf8");
const sitemap = readFileSync(new URL("../sitemap.ts", import.meta.url), "utf8");

describe("planos e preços", () => {
  it("publica os três planos com os preços decididos", () => {
    expect(planosPage).toContain('title: "Planos e preços | Anderson Palafoz"');
    expect(planosPage).toContain("Individual online");
    expect(planosPage).toContain("R$ 75");
    expect(planosPage).toContain("R$ 280");
    expect(planosPage).toContain("R$ 520");
    expect(planosPage).toContain("R$ 400/aluno/mês enquanto matriculado");
    expect(planosPage).toContain("Individual presencial");
    expect(planosPage).toContain("R$ 100");
    expect(planosPage).toContain("R$ 370");
    expect(planosPage).toContain("R$ 700");
    expect(planosPage).toContain("Turma online");
    expect(planosPage).toContain("R$ 450");
  });

  it("deixa as regras claras para o aluno", () => {
    expect(planosPage).toContain("no mínimo 4 alunos");
    expect(planosPage).toContain("No máximo 6 alunos por turma");
    expect(planosPage).toContain("sempre na residência do aluno");
    expect(planosPage).toContain("Material digital incluído");
    expect(planosPage).toContain("R$ 5 por aula");
    expect(planosPage).toContain("Área do aluno após matrícula e liberação do acesso");
    expect(planosPage).toContain("não atendo terças e sábados");
    expect(planosPage).toContain("sempre online e dura cerca de 30 minutos");
  });

  it("lista Pix ou cartão — o aluno escolhe", () => {
    expect(planosPage).toContain("Você escolhe como pagar");
    expect(planosPage).not.toMatch(/boleto/i);
    expect(planosPage).toMatch(/Pix ou cartão de crédito/i);
    expect(planosPage).toContain("mensalidade vence no dia 10");
    expect(planosPage).toContain("pelo menos 24 horas");
  });

  it("liga a página ao teste de nível e ao WhatsApp", () => {
    expect(planosPage).toContain('href: "/teste-de-nivel"');
    expect(planosPage).toContain("CONTACT_WHATSAPP_HOMEPAGE_URL");
    expect(planosPage).toContain("CONTACT_WHATSAPP_TRIAL_URL");
    expect(planosPage).toContain("buildWhatsAppUrl");
    // Número certo vem de lib/contact, nunca hardcoded na página.
    expect(planosPage).not.toContain("wa.me/");
  });

  it("harmoniza a experimental e publica a frequência recomendada da turma", () => {
    expect(planosPage).toContain("cerca de 30 minutos");
    expect(planosPage).toContain("2 aulas por semana");
    expect(planosPage).toContain("Turma só online, por videochamada no WhatsApp ou no Google Meet, com 4 a 6 alunos");
  });

  it("está ligada no menu, no rodapé e no sitemap", () => {
    expect(navbar).toContain('{ href: "/planos", label: "Planos" }');
    expect(footer).toContain('["Planos e preços", "/planos"]');
    expect(sitemap).toContain('path: "/planos"');
  });
});
