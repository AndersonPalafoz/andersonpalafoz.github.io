import { describe, expect, it } from "vitest";
import {
  canLinkExternalStudentToOffer,
  canProvisionExternalAccess,
  isLinkableStudentAccount,
  linkIdentityMatches,
  normalizeOfferStudentStatus,
} from "./student-link-validation";

describe("isLinkableStudentAccount", () => {
  it("só aluno aprovado e não excluído", () => {
    expect(isLinkableStudentAccount({ role: "user", approvalStatus: "approved", deletedAt: null })).toBe(true);
    expect(isLinkableStudentAccount({ role: "professor", approvalStatus: "approved", deletedAt: null })).toBe(false);
    expect(isLinkableStudentAccount({ role: "admin", approvalStatus: "approved", deletedAt: null })).toBe(false);
    expect(isLinkableStudentAccount({ role: "user", approvalStatus: "pending", deletedAt: null })).toBe(false);
    expect(isLinkableStudentAccount({ role: "user", approvalStatus: "rejected", deletedAt: null })).toBe(false);
    expect(isLinkableStudentAccount({ role: "user", approvalStatus: "approved", deletedAt: new Date() })).toBe(false);
    expect(isLinkableStudentAccount(null)).toBe(false);
  });
});

describe("normalizeOfferStudentStatus — allowlist", () => {
  it("aceita o vocabulário da oferta e sinônimos, rejeita o resto", () => {
    expect(normalizeOfferStudentStatus("active")).toBe("active");
    expect(normalizeOfferStudentStatus(" Pausado ")).toBe("inactive");
    expect(normalizeOfferStudentStatus("concluído")).toBe("completed");
    expect(normalizeOfferStudentStatus("cancelled")).toBe("cancelled");
    expect(normalizeOfferStudentStatus("qualquer-coisa")).toBeNull();
    expect(normalizeOfferStudentStatus("")).toBeNull();
    expect(normalizeOfferStudentStatus(undefined)).toBeNull();
    expect(normalizeOfferStudentStatus(42)).toBeNull();
  });
});

describe("canProvisionExternalAccess", () => {
  it("só aluno externo ativo ou concluído recebe acesso", () => {
    expect(canProvisionExternalAccess("active")).toBe(true);
    expect(canProvisionExternalAccess("completed")).toBe(true);
    expect(canProvisionExternalAccess("inactive")).toBe(false);
    expect(canProvisionExternalAccess("cancelled")).toBe(false);
    expect(canProvisionExternalAccess(null)).toBe(false);
  });
});

describe("linkIdentityMatches", () => {
  it("rejeita divergência de e-mail ou nome, aceita nome social e acento", () => {
    const target = { targetNames: ["Maria José Silva", "Maju"], targetEmail: "maria@exemplo.test" };
    expect(linkIdentityMatches({ providedName: "maria jose silva", providedEmail: "MARIA@exemplo.test", ...target })).toBe(true);
    expect(linkIdentityMatches({ providedName: "Maju", ...target })).toBe(true);
    expect(linkIdentityMatches({ providedName: "Outra Pessoa", ...target })).toBe(false);
    expect(linkIdentityMatches({ providedEmail: "outra@exemplo.test", ...target })).toBe(false);
    expect(linkIdentityMatches({ ...target })).toBe(true);
  });
});

describe("canLinkExternalStudentToOffer", () => {
  it("turma de origem ou turma gerenciada; oferta sem origem falha fechada", () => {
    expect(canLinkExternalStudentToOffer({ externalStudentClassId: 5, offerSourceExternalClassId: 5, managesExternalStudentClass: false })).toBe(true);
    expect(canLinkExternalStudentToOffer({ externalStudentClassId: 5, offerSourceExternalClassId: 6, managesExternalStudentClass: true })).toBe(true);
    expect(canLinkExternalStudentToOffer({ externalStudentClassId: 5, offerSourceExternalClassId: 6, managesExternalStudentClass: false })).toBe(false);
    expect(canLinkExternalStudentToOffer({ externalStudentClassId: 5, offerSourceExternalClassId: null, managesExternalStudentClass: false })).toBe(false);
  });
});
