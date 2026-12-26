/**
 * Proteção CSRF das mutações /api (auditoria de segurança de 26/12/2026,
 * Lote 2).
 *
 * `SameSite=Lax` mitiga o CSRF clássico, mas não bastava: sem checagem de
 * origem e sem exigir Content-Type, um formulário cross-site `text/plain`
 * conseguia enviar JSON válido para as rotas (janela Lax-Allow-Unsafe do
 * Chromium ou origem same-site comprometida). O proxy aplica esta regra
 * antes de qualquer handler:
 *
 * - Mutação (POST/PUT/PATCH/DELETE) em /api exige `Origin` igual à origem
 *   da requisição; sem `Origin`, exige `Sec-Fetch-Site: same-origin|none`.
 *   `Sec-Fetch-Site: cross-site|same-site` é rejeitado sempre.
 * - Corpo presente exige Content-Type de API conhecida
 *   (application/json, multipart/form-data, application/x-www-form-urlencoded).
 *   `text/plain` e tipos arbitrários são rejeitados — é o vetor do
 *   formulário simples sem preflight.
 *
 * Exceções mínimas (autenticação própria, sem cookie de sessão):
 * webhook Stripe (assinatura), cron agendado (segredo), handlers do
 * NextAuth (CSRF token próprio) e o relatório CSP do navegador. As rotas
 * próprias sob /api/auth (register, change-password, forgot-password,
 * verify-email) NÃO são exceção: usam cookie/sessão e seguem a regra.
 */

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const ALLOWED_CONTENT_TYPES = [
  "application/json",
  "multipart/form-data",
  "application/x-www-form-urlencoded",
];

const NEXTAUTH_SEGMENTS = new Set([
  "signin",
  "signout",
  "callback",
  "session",
  "csrf",
  "providers",
  "error",
  "_log",
]);

export function isCsrfExemptPath(pathname: string): boolean {
  if (pathname === "/api/stripe/webhook") return true;
  if (pathname === "/api/csp-report") return true;
  if (pathname.startsWith("/api/scheduled/")) return true;
  if (pathname.startsWith("/api/auth/")) {
    const segment = pathname.slice("/api/auth/".length).split("/")[0];
    return NEXTAUTH_SEGMENTS.has(segment);
  }
  return false;
}

export type CsrfCheckInput = {
  method: string;
  pathname: string;
  /** Origem da própria requisição (scheme + host), ex. https://site.test */
  requestOrigin: string;
  origin: string | null | undefined;
  secFetchSite: string | null | undefined;
  contentType: string | null | undefined;
  /** Content-Length declarado; null/0 = sem corpo. */
  contentLength: string | null | undefined;
};

export type CsrfCheckResult =
  | { ok: true }
  | { ok: false; status: 403 | 415; error: string };

const FORBIDDEN: CsrfCheckResult = {
  ok: false,
  status: 403,
  error: "Origem da requisição não permitida.",
};

export function checkCsrf(input: CsrfCheckInput): CsrfCheckResult {
  if (!input.pathname.startsWith("/api/")) return { ok: true };
  if (!MUTATING_METHODS.has(input.method.toUpperCase())) return { ok: true };
  if (isCsrfExemptPath(input.pathname)) return { ok: true };

  const secFetchSite = input.secFetchSite?.trim().toLowerCase();
  if (secFetchSite === "cross-site" || secFetchSite === "same-site") {
    return FORBIDDEN;
  }

  const origin = input.origin?.trim();
  if (origin) {
    let originUrl: URL;
    try {
      originUrl = new URL(origin);
    } catch {
      return FORBIDDEN;
    }
    if (originUrl.origin !== input.requestOrigin) return FORBIDDEN;
  } else if (secFetchSite !== "same-origin" && secFetchSite !== "none") {
    // Sem Origin e sem Sec-Fetch-Site confiável não dá para provar que a
    // mutação partiu do próprio site: falha fechada.
    return FORBIDDEN;
  }

  const declaredLength = Number(input.contentLength ?? "");
  const hasBody = Number.isFinite(declaredLength) && declaredLength > 0;
  if (hasBody) {
    const contentType = (input.contentType ?? "").split(";")[0].trim().toLowerCase();
    if (!ALLOWED_CONTENT_TYPES.includes(contentType)) {
      return {
        ok: false,
        status: 415,
        error: "Tipo de conteúdo não suportado para esta requisição.",
      };
    }
  }

  return { ok: true };
}
