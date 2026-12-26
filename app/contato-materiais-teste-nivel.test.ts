import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (relativePath: string) =>
  readFileSync(join(process.cwd(), relativePath), "utf8");

const contato = read("app/contato/page.tsx");
const contactForm = read("components/contact-form.tsx");
const trialForm = read("components/trial-request-form.tsx");
const materiais = read("app/materiais/page.tsx");
const materialDetail = read("app/materiais/[id]/page.tsx");
const vitrine = read("components/materiais-vitrine.tsx");
const catalogoVitrine = read("lib/materiais-vitrine-catalogo.ts");
const teste = read("app/teste-de-nivel/page.tsx");
const quiz = read("components/level-test-quiz.tsx");
const levelTest = read("lib/level-test.ts");

describe("contato, materiais e teste de nível — regras do Anderson", () => {
  it("marca Anderson Palafoz, nunca AndersonEdu, nas três frentes", () => {
    for (const source of [contato, materiais, materialDetail, vitrine, teste, quiz]) {
      expect(source).not.toContain("AndersonEdu");
    }
    expect(contato).toContain("Anderson Palafoz, professor de inglês");
  });

  it("experimental gratuita online guiada, sem terças/sábados nem horário prometido", () => {
    expect(read("app/aula-experimental/page.tsx")).toContain("Aula experimental gratuita");
    expect(trialForm).toContain("Sempre online, cerca de 30 minutos");
    expect(trialForm).toContain("Prévia da mensagem");
    expect(trialForm).toContain("Nenhum horário é reservado automaticamente");
    expect(trialForm).toContain("Terças e sábados não entram");
    expect(trialForm).not.toContain('"Terça"');
    expect(trialForm).not.toContain('"Sábado"');
    expect(levelTest).toContain("terças e sábados não entram");
  });

  it("contato mantém honeypot e confirmação, sem resposta paga", () => {
    expect(contactForm).toContain('name="website"');
    expect(contactForm).toContain("tabIndex={-1}");
    expect(contactForm).toContain("Mensagem recebida");
    expect(contactForm).toContain('fetch("/api/contact"');
  });

  it("materiais: capas e preços da vitrine intactos, superadmin só pelo botão existente", () => {
    expect(catalogoVitrine.match(/^ {4}capa: /gm)).toHaveLength(10);
    expect(vitrine).toContain("SuperAdminMaterialPreviewButton");
    expect(catalogoVitrine).toContain('preco: "R$ 19,90"');
    expect(catalogoVitrine).toContain('preco: "R$ 29,90"');
    expect(catalogoVitrine).toContain('preco: "R$ 24,90"');
    // Retry precisa forçar nova busca mesmo já estando na página 1.
    expect(materiais).toContain("setRetryCount");
    expect(materiais).toContain("retryCount]);");
  });

  it("teste de nível mostra resultado sem exigir contato e sem promessa", () => {
    expect(teste).toContain("sem cadastro e sem deixar e-mail ou WhatsApp");
    expect(quiz).toContain("sem cadastro e sem deixar contato");
    expect(quiz).toContain("não é um\n            exame oficial e não vale como certificado");
    expect(quiz).toContain('href="/materiais"');
    expect(quiz).toContain('href="/planos"');
    expect(levelTest).not.toContain("ganhar fluência");
    expect(levelTest).not.toContain("refinar a fluência");
  });

  it("detalhe do material sem fonte abaixo de 16px", () => {
    expect(materialDetail).not.toContain("text-xs");
    expect(materialDetail).not.toContain("text-sm");
  });
});
