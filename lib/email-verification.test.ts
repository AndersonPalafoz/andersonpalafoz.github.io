import { describe, expect, it } from "vitest";
import { decideGoogleMerge, isAccountEmailVerified } from "./email-verification-policy";

const verifiedAt = new Date("2026-12-26T12:00:00Z");

describe("isAccountEmailVerified", () => {
  it("conta de senha autocadastrada sem prova é NÃO verificada", () => {
    expect(
      isAccountEmailVerified({ loginMethod: "credentials", passwordHash: "hash" }, null),
    ).toBe(false);
  });

  it("prova registrada verifica qualquer conta", () => {
    expect(
      isAccountEmailVerified({ loginMethod: "credentials", passwordHash: "hash" }, verifiedAt),
    ).toBe(true);
  });

  it("Google e contas provisionadas pela equipe já provaram o e-mail", () => {
    for (const loginMethod of ["google", "admin-created", "external-password"]) {
      expect(isAccountEmailVerified({ loginMethod, passwordHash: "hash" }, null)).toBe(true);
    }
  });

  it("conta sem senha não tem credencial pré-sequestrável", () => {
    expect(isAccountEmailVerified({ loginMethod: "credentials", passwordHash: null }, null)).toBe(true);
    expect(isAccountEmailVerified({ loginMethod: null, passwordHash: null }, null)).toBe(true);
  });
});

describe("decideGoogleMerge — pré-sequestro", () => {
  it("sem conta existente, cria já verificada", () => {
    expect(decideGoogleMerge(null)).toBe("create-verified");
  });

  it("conta de senha não verificada: fusão só invalidando a senha pré-criada", () => {
    expect(
      decideGoogleMerge({ loginMethod: "credentials", passwordHash: "hash-do-atacante" }),
    ).toBe("invalidate-precreated-password");
  });

  it("conta já verificada funde sem mexer na senha", () => {
    expect(
      decideGoogleMerge({
        loginMethod: "credentials",
        passwordHash: "hash",
        emailVerifiedAt: verifiedAt,
      }),
    ).toBe("merge-verified");
    expect(decideGoogleMerge({ loginMethod: "google", passwordHash: null })).toBe(
      "merge-verified",
    );
  });
});
