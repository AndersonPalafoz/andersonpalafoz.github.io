import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CERTIFICATE_DISCLAIMER,
  checkoutAcceptanceMetadata,
  formatBrlFromCents,
  hasSpeakingConsent,
  priceChangedSinceConfirmation,
  validateAcceptanceDeclarations,
} from "./consent-guardrails";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("guardrails P0 CDC/LGPD sem migração", () => {
  it("aceite e declaração de maioridade/responsável são atos separados", () => {
    expect(validateAcceptanceDeclarations(null)?.code).toBe("TERMS_ACCEPTANCE_REQUIRED");
    expect(validateAcceptanceDeclarations({})?.code).toBe("TERMS_ACCEPTANCE_REQUIRED");
    expect(validateAcceptanceDeclarations({ acceptedTerms: "true" })?.code).toBe(
      "TERMS_ACCEPTANCE_REQUIRED",
    );
    expect(validateAcceptanceDeclarations({ acceptedTerms: true })?.code).toBe(
      "ADULT_OR_GUARDIAN_DECLARATION_REQUIRED",
    );
    expect(
      validateAcceptanceDeclarations({ acceptedTerms: true, adultOrGuardianDeclaration: 1 })?.code,
    ).toBe("ADULT_OR_GUARDIAN_DECLARATION_REQUIRED");
    expect(
      validateAcceptanceDeclarations({ acceptedTerms: true, adultOrGuardianDeclaration: true }),
    ).toBeNull();
  });

  it("aceite do checkout vai aos metadados Stripe com versão e instante", () => {
    const metadata = checkoutAcceptanceMetadata(new Date("2026-12-26T12:00:00.000Z"));
    expect(metadata.terms_version).toMatch(/^termos-/);
    expect(metadata.privacy_version).toMatch(/^privacidade-/);
    expect(metadata.terms_accepted_at).toBe("2026-12-26T12:00:00.000Z");
    expect(metadata.adult_or_guardian_declaration).toBe("1");
  });

  it("preço divergente do confirmado bloqueia; ausência não inventa bloqueio", () => {
    expect(priceChangedSinceConfirmation(7500, 7500)).toBe(false);
    expect(priceChangedSinceConfirmation(7500, 8000)).toBe(true);
    expect(priceChangedSinceConfirmation(undefined, 8000)).toBe(false);
    expect(priceChangedSinceConfirmation("7500", 8000)).toBe(false);
    expect(formatBrlFromCents(7500)).toContain("75,00");
  });

  it("opt-in de Speaking só com o valor exato", () => {
    expect(hasSpeakingConsent("1")).toBe(true);
    expect(hasSpeakingConsent("true")).toBe(false);
    expect(hasSpeakingConsent(null)).toBe(false);
  });

  it("checkout exige aceite no servidor antes de criar sessão Stripe", () => {
    const route = read("app/api/stripe/checkout/route.ts");
    expect(route).toContain("validateAcceptanceDeclarations(body)");
    expect(route.indexOf("validateAcceptanceDeclarations(body)")).toBeLessThan(
      route.indexOf("stripe.checkout.sessions.create"),
    );
    expect(route.match(/checkoutAcceptanceMetadata\(attempt\.windowStart\)/g)).toHaveLength(3);
    expect(route.match(/PRICE_CHANGED_ERROR/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("cadastro e solicitação de acesso exigem as declarações no servidor", () => {
    expect(read("app/api/auth/register/route.ts")).toContain(
      "validateAcceptanceDeclarations(parsed.value)",
    );
    const requestRole = read("app/api/user/request-role/route.ts");
    expect(requestRole).toContain('requestedRole === "student"');
    expect(requestRole).toContain("validateAcceptanceDeclarations");
    const page = read("app/cadastro/page.tsx");
    expect(page).toContain("responsável legal do aluno menor");
    expect(page).toContain("disabled={saving || !declarationsOk}");
  });

  it("resumo discriminado e checkboxes separados antes de pagar", () => {
    const button = read("components/enroll-button.tsx");
    expect(button).toContain("Resumo da compra");
    expect(button).toContain("Total antes de cupom");
    expect(button).toContain("Taxas adicionais do site");
    expect(button).toContain("7 dias corridos");
    expect(button).toContain("expectedPriceCents: priceCents");
    expect(button).toContain("CERTIFICATE_DISCLAIMER");
  });

  it("confirmação pós-pagamento discrimina subtotal, desconto e total", () => {
    const session = read("app/api/stripe/session/route.ts");
    expect(session).toContain("amountSubtotal: stripeSession.amount_subtotal");
    expect(session).toContain("amount_discount");
    const page = read("app/pagamento/sucesso/page.tsx");
    expect(page).toContain("Desconto de cupom");
    expect(page).toContain("Total pago");
    expect(page).toContain("Material adquirido");
  });

  it("Speaking exige opt-in no servidor antes do upload e na tela", () => {
    const route = read("app/api/speaking/attempts/route.ts");
    expect(route.indexOf("hasSpeakingConsent")).toBeLessThan(route.indexOf("uploadLearningAudio(user.id"));
    const page = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
    expect(page).toContain('formData.append("speakingConsent", "1")');
    expect(page).toContain("disabled={savingSpeaking || !speakingConsent}");
    expect(page).toContain("autorização do responsável legal");
  });

  it("ranking segue desligado até o gate de opt-in", () => {
    const gates = read("lib/gates-evidencia-2fa-leaderboard-cpf.ts");
    expect(gates).toContain("enabled: false");
    expect(read("app/api/leaderboard/route.ts")).toContain("Ranking não disponível.");
  });

  it("disclaimer de certificado de curso livre onde há promessa", () => {
    expect(CERTIFICATE_DISCLAIMER).toContain("curso livre");
    expect(CERTIFICATE_DISCLAIMER).toContain("não é certificação oficial de proficiência");
    for (const path of [
      "app/dashboard/certificados/page.tsx",
      "app/verificar/[code]/page.tsx",
      "lib/certificate-pdf.ts",
    ]) {
      expect(read(path)).toContain("curso livre");
    }
    expect(read("components/certificate-modal.tsx")).toContain("CERTIFICATE_DISCLAIMER");
  });
});
