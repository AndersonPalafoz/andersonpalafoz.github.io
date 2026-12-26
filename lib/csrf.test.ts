import { describe, expect, it } from "vitest";
import { checkCsrf, isCsrfExemptPath } from "./csrf";

const base = {
  method: "POST",
  pathname: "/api/notes",
  requestOrigin: "https://exemplo.test",
  origin: "https://exemplo.test",
  secFetchSite: "same-origin",
  contentType: "application/json",
  contentLength: "42",
};

describe("checkCsrf — mutações /api", () => {
  it("aceita mutação same-origin com JSON", () => {
    expect(checkCsrf(base)).toEqual({ ok: true });
    expect(checkCsrf({ ...base, contentType: "application/json; charset=utf-8" }).ok).toBe(true);
    expect(checkCsrf({ ...base, contentType: "multipart/form-data; boundary=abc" }).ok).toBe(true);
  });

  it("rejeita Origin de outro site ou subdomínio", () => {
    expect(checkCsrf({ ...base, origin: "https://evil.test" }).ok).toBe(false);
    expect(checkCsrf({ ...base, origin: "https://sub.exemplo.test" }).ok).toBe(false);
    expect(checkCsrf({ ...base, origin: "http://exemplo.test" }).ok).toBe(false);
    expect(checkCsrf({ ...base, origin: "null" }).ok).toBe(false);
  });

  it("rejeita Sec-Fetch-Site cross-site/same-site mesmo com Origin forjado", () => {
    expect(checkCsrf({ ...base, secFetchSite: "cross-site" }).ok).toBe(false);
    expect(checkCsrf({ ...base, secFetchSite: "same-site" }).ok).toBe(false);
  });

  it("sem Origin, exige Sec-Fetch-Site same-origin/none", () => {
    expect(checkCsrf({ ...base, origin: null }).ok).toBe(true);
    expect(checkCsrf({ ...base, origin: null, secFetchSite: "none" }).ok).toBe(true);
    expect(checkCsrf({ ...base, origin: null, secFetchSite: null }).ok).toBe(false);
  });

  it("rejeita formulário text/plain com JSON (vetor sem preflight)", () => {
    const result = checkCsrf({ ...base, contentType: "text/plain" });
    expect(result).toMatchObject({ ok: false, status: 415 });
    expect(checkCsrf({ ...base, contentType: null }).ok).toBe(false);
  });

  it("mutação sem corpo não exige Content-Type", () => {
    expect(checkCsrf({ ...base, method: "DELETE", contentType: null, contentLength: null }).ok).toBe(true);
    expect(checkCsrf({ ...base, method: "PUT", contentType: null, contentLength: "0" }).ok).toBe(true);
  });

  it("leitura e rotas fora de /api não são afetadas", () => {
    expect(checkCsrf({ ...base, method: "GET", origin: "https://evil.test" }).ok).toBe(true);
    expect(checkCsrf({ ...base, pathname: "/dashboard", origin: "https://evil.test" }).ok).toBe(true);
  });
});

describe("exceções mínimas", () => {
  it("webhook, cron, NextAuth e CSP passam; rotas próprias de auth não", () => {
    for (const pathname of [
      "/api/stripe/webhook",
      "/api/scheduled/cleanup-trash",
      "/api/auth/callback/google",
      "/api/auth/signout",
      "/api/auth/csrf",
      "/api/csp-report",
    ]) {
      expect(isCsrfExemptPath(pathname), pathname).toBe(true);
      expect(
        checkCsrf({ ...base, pathname, origin: "https://evil.test", contentType: "text/plain" }).ok,
        pathname,
      ).toBe(true);
    }
    for (const pathname of [
      "/api/auth/register",
      "/api/auth/change-password",
      "/api/auth/forgot-password",
      "/api/auth/verify-email",
      "/api/stripe/checkout",
    ]) {
      expect(isCsrfExemptPath(pathname), pathname).toBe(false);
    }
  });
});
