import { describe, expect, it } from "vitest";
import {
  DEFINITIVE_PHOTO_SLOT,
  PUBLISHED_TESTIMONIALS,
  SIGNATURE_SLOT,
  canRenderPersonalAsset,
  isPublishableTestimonial,
  publishableTestimonials,
  validateDefinitivePhotoUpload,
  validateSignatureUpload,
  validateTestimonialSubmission,
  type TestimonialRecord,
} from "@/lib/site-personal-assets";

describe("slots pessoais desligados por padrão", () => {
  it("assinatura e foto definitiva nascem sem arquivo e sem renderizar", () => {
    expect(SIGNATURE_SLOT.src).toBeNull();
    expect(DEFINITIVE_PHOTO_SLOT.src).toBeNull();
    expect(canRenderPersonalAsset(SIGNATURE_SLOT)).toBe(false);
    expect(canRenderPersonalAsset(DEFINITIVE_PHOTO_SLOT)).toBe(false);
  });

  it("arquivo sem aprovação do dono não renderiza", () => {
    expect(
      canRenderPersonalAsset({ status: "in-review", src: "/assinatura.png", approvedAt: null }),
    ).toBe(false);
    expect(
      canRenderPersonalAsset({ status: "approved", src: "/assinatura.png", approvedAt: null }),
    ).toBe(false);
    expect(
      canRenderPersonalAsset({
        status: "approved",
        src: "/assinatura.png",
        approvedAt: "2027-01-10T12:00:00-03:00",
      }),
    ).toBe(true);
  });

  it("nenhum depoimento publicado até existir relato real aprovado", () => {
    expect(PUBLISHED_TESTIMONIALS).toEqual([]);
  });
});

describe("especificações de upload", () => {
  it("recusa assinatura JPEG, sem transparência ou pequena", () => {
    const errors = validateSignatureUpload({
      mimeType: "image/jpeg",
      width: 800,
      height: 200,
      bytes: 100_000,
      hasTransparency: false,
    });
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });

  it("aceita PNG transparente em resolução de impressão", () => {
    expect(
      validateSignatureUpload({
        mimeType: "image/png",
        width: 1800,
        height: 600,
        bytes: 400_000,
        hasTransparency: true,
      }),
    ).toEqual([]);
  });

  it("recusa foto de perfil pequena como foto definitiva", () => {
    const errors = validateDefinitivePhotoUpload({
      mimeType: "image/jpeg",
      width: 240,
      height: 240,
      bytes: 30_000,
    });
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });

  it("aceita foto 4:5 em alta resolução", () => {
    expect(
      validateDefinitivePhotoUpload({
        mimeType: "image/jpeg",
        width: 2000,
        height: 2500,
        bytes: 3_000_000,
      }),
    ).toEqual([]);
  });
});

const baseRecord: TestimonialRecord = {
  id: "exemplo-de-teste",
  quote: "Texto de teste unitário, nunca publicado.",
  displayName: "Nome de Teste",
  isMinor: false,
  status: "approved",
  approvedByOwnerAt: "2027-01-10T12:00:00-03:00",
  consent: {
    grantedAt: "2027-01-09T12:00:00-03:00",
    channels: ["site"],
    textVersion: "consentimento-depoimento-v1",
    photoAuthorized: false,
  },
};

describe("depoimento só publica com consentimento e aprovação", () => {
  it("publica no canal autorizado e não nos demais", () => {
    expect(isPublishableTestimonial(baseRecord, "site")).toBe(true);
    expect(isPublishableTestimonial(baseRecord, "instagram")).toBe(false);
  });

  it("sem consentimento, pendente ou revogado não publica", () => {
    expect(isPublishableTestimonial({ ...baseRecord, consent: null })).toBe(false);
    expect(isPublishableTestimonial({ ...baseRecord, status: "pending-review" })).toBe(false);
    expect(isPublishableTestimonial({ ...baseRecord, status: "revoked" })).toBe(false);
    expect(isPublishableTestimonial({ ...baseRecord, approvedByOwnerAt: null })).toBe(false);
  });

  it("menor de idade exige autorização do responsável", () => {
    expect(isPublishableTestimonial({ ...baseRecord, isMinor: true })).toBe(false);
    expect(
      isPublishableTestimonial({
        ...baseRecord,
        isMinor: true,
        consent: { ...baseRecord.consent!, guardianGrantedAt: "2027-01-09T13:00:00-03:00" },
      }),
    ).toBe(true);
  });

  it("filtro mantém só os publicáveis", () => {
    expect(
      publishableTestimonials([baseRecord, { ...baseRecord, id: "x", consent: null }]),
    ).toHaveLength(1);
  });
});

describe("coleta de depoimento", () => {
  it("exige consentimento, canal e responsável para menor", () => {
    const errors = validateTestimonialSubmission({
      quote: "Curto",
      displayName: "",
      isMinor: true,
      consentAccepted: false,
      channels: [],
    });
    expect(errors.length).toBeGreaterThanOrEqual(4);
  });
});
