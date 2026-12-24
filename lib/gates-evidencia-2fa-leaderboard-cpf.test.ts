import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CERTIFICATE_EVIDENCE_GATE,
  CPF_GATE,
  LEADERBOARD_GATE,
  TWO_FACTOR_GATE,
  decideCpfUpdate,
  evaluateCertificateEvidence,
  maskCpf,
  projectLeaderboard,
  twoFactorState,
} from "./gates-evidencia-2fa-leaderboard-cpf";

const read = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), "utf8");

const units = (both: number) =>
  Array.from({ length: 12 }, (_, i) => ({
    unit: i + 1,
    speakingCorrected: i < both,
    writingCorrected: i < both,
  }));

describe("gates evidência/2FA/leaderboard/CPF (recomendadas 24/12/2026)", () => {
  it("todos os gates seguem desligados; finalidade do CPF não inventada", () => {
    for (const gate of [
      CERTIFICATE_EVIDENCE_GATE,
      TWO_FACTOR_GATE,
      LEADERBOARD_GATE,
      CPF_GATE,
    ]) {
      expect(gate.enabled).toBe(false);
      expect(gate.status).toBe("APROVADO_RECOMENDADAS_20261224");
    }
    expect(CPF_GATE.collectNewCpf).toBe(false);
    expect(CPF_GATE.purpose).toBeNull();
    expect(CPF_GATE.visibility).toBeNull();
    expect(CPF_GATE.retention).toBeNull();
    expect(LEADERBOARD_GATE.visibility).toBe("none");
  });

  it("evidência completa atende à D4-A em sombra, mas NÃO autoriza emissão", () => {
    const r = evaluateCertificateEvidence({
      units: units(9),
      finalExam: { taken: true, score: null },
      participation: { attended: 36, total: 48 },
    });
    expect(r.evidenceMeetsRecommended).toBe(true);
    expect(r.issuanceAllowed).toBe(false);
    expect(r.gateEnabled).toBe(false);
    expect(r.participationPercent).toBe(75);
    expect(r.finalExamScore).toBeNull();
  });

  it("8/12, prova não feita e 74,9% não atendem; sem encontro é indeterminado", () => {
    const r = evaluateCertificateEvidence({
      units: units(8),
      finalExam: { taken: false, score: null },
      participation: { attended: 749, total: 1000 },
    });
    expect(r.evidenceMeetsRecommended).toBe(false);
    expect(r.missing).toHaveLength(3);
    const semEncontro = evaluateCertificateEvidence({
      units: units(12),
      finalExam: { taken: true, score: 8 },
      participation: { attended: 0, total: 0 },
    });
    expect(semEncontro.participationPercent).toBeNull();
    expect(semEncontro.evidenceMeetsRecommended).toBe(false);
  });

  it("emissão de certificado não importa o gate (sombra não bloqueia)", () => {
    expect(read("lib/certificate-service.ts")).not.toContain(
      "gates-evidencia-2fa-leaderboard-cpf",
    );
  });

  it("2FA honesto: Google é da conta Google; e-mail/senha sem TOTP novo", () => {
    expect(twoFactorState("google").mode).toBe("google-account");
    for (const provider of ["credentials", null, undefined, "outro"]) {
      const state = twoFactorState(provider);
      expect(state.mode).toBe("unavailable");
      expect(state.ownTotpAvailable).toBe(false);
      expect(state.enrollmentAllowed).toBe(false);
      expect(state.loginStepRequired).toBe(false);
    }
    const section = read("components/profile-security-section.tsx");
    expect(section).toContain("twoFactorState");
    expect(section).toContain("ainda não está disponível");
  });

  it("leaderboard desligado: projeção vazia e rota 404 antes do banco", () => {
    expect(
      projectLeaderboard([
        { userId: 1, name: "Alguém", totalXp: 999, medalsCount: 9 },
      ]),
    ).toEqual([]);
    const route = read("app/api/leaderboard/route.ts");
    expect(route).toContain("isApprovedStudentSession");
    expect(route).toContain('error: "Ranking não disponível."');
    expect(route.indexOf("Ranking não disponível")).toBeLessThan(
      route.indexOf("db.query.users"),
    );
  });

  it("CPF: máscara só com 2 dígitos; novo recusado, apagar/manter pode", () => {
    expect(maskCpf("123.456.789-09")).toBe("***.***.***-09");
    expect(maskCpf("123")).toBeNull();
    expect(decideCpfUpdate({ existing: null, incoming: undefined }).action).toBe("keep");
    expect(
      decideCpfUpdate({ existing: "123.456.789-09", incoming: "12345678909" }).action,
    ).toBe("keep");
    expect(decideCpfUpdate({ existing: "123.456.789-09", incoming: "" })).toEqual({
      action: "clear",
      cpf: null,
    });
    expect(
      decideCpfUpdate({ existing: null, incoming: "123.456.789-09" }).action,
    ).toBe("reject-new-collection");
    expect(
      decideCpfUpdate({ existing: "123.456.789-09", incoming: "987.654.321-00" }).action,
    ).toBe("reject-new-collection");
  });

  it("perfil: API recusa CPF novo com 403 e tela é só leitura com Apagar", () => {
    const route = read("app/api/user/profile/route.ts");
    expect(route).toContain("decideCpfUpdate");
    expect(route).toContain("reject-new-collection");
    expect(route).toContain("status: 403");
    const form = read("components/profile-form.tsx");
    expect(form).toContain("maskedCpf");
    expect(form).toContain("cpfTouched ?");
    expect(form).toContain("readOnly placeholder=\"Coleta pausada\"");
    expect(form).toContain(">Apagar</button>");
    expect(form).toContain("coleta de CPF novo está pausada");
  });
});
