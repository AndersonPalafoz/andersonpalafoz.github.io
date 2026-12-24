import { describe, expect, it } from "vitest";
import { hashPassword } from "./password";
import { REAUTH_WINDOW_MS, checkSensitiveReauth, isRecentGoogleReauth } from "./reauth";

const NOW = 1_800_000_000_000;

describe("reautenticação recente (senha ou Google)", () => {
  it("Google recente dentro da janela conta; fora, não", () => {
    expect(isRecentGoogleReauth("google", NOW - 60_000, NOW)).toBe(true);
    expect(isRecentGoogleReauth("google", NOW - REAUTH_WINDOW_MS, NOW)).toBe(true);
    expect(isRecentGoogleReauth("google", NOW - REAUTH_WINDOW_MS - 1, NOW)).toBe(false);
    expect(isRecentGoogleReauth("google", undefined, NOW)).toBe(false);
    expect(isRecentGoogleReauth("credentials", NOW, NOW)).toBe(false);
    expect(isRecentGoogleReauth("google", NOW + 10 * 60_000, NOW)).toBe(false);
  });

  it("conta só-Google sem reauth recente é recusada", () => {
    expect(checkSensitiveReauth({
      passwordHash: null, currentPassword: "", provider: "google", reauthAt: NOW - 60 * 60_000, now: NOW,
    })).toEqual({ ok: false, code: "google_reauth_required" });
    expect(checkSensitiveReauth({
      passwordHash: null, currentPassword: "", provider: "google", reauthAt: undefined, now: NOW,
    })).toEqual({ ok: false, code: "google_reauth_required" });
  });

  it("conta só-Google com reauth recente passa", () => {
    expect(checkSensitiveReauth({
      passwordHash: null, currentPassword: "", provider: "google", reauthAt: NOW - 5_000, now: NOW,
    })).toEqual({ ok: true, method: "google" });
  });

  it("conta com senha: senha atual ou Google recente, qualquer um", () => {
    const passwordHash = hashPassword("SenhaForte!2026");
    expect(checkSensitiveReauth({
      passwordHash, currentPassword: "SenhaForte!2026", provider: "credentials", reauthAt: undefined, now: NOW,
    })).toEqual({ ok: true, method: "password" });
    expect(checkSensitiveReauth({
      passwordHash, currentPassword: "", provider: "google", reauthAt: NOW - 5_000, now: NOW,
    })).toEqual({ ok: true, method: "google" });
    expect(checkSensitiveReauth({
      passwordHash, currentPassword: "errada", provider: "credentials", reauthAt: undefined, now: NOW,
    })).toEqual({ ok: false, code: "reauth_required" });
  });
});
