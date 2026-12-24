/**
 * GoatCounter (cadastro gratuito): DESLIGADO atrás do gate.
 * Sem cookies, sem identificador persistente, sem PII: só caminho
 * limpo (sem query, sem id, sem e-mail) e eventos de lista fechada.
 * Respeita Do Not Track. Código do site vem do servidor (sem
 * NEXT_PUBLIC_), e nada carrega antes do gate de Anderson.
 */
import { keyedEnabled, type Env } from "./config.ts";

const ALLOWED_EVENTS = new Set([
  "experimental-clique", "planos-clique", "material-gratis-clique",
  "dicionario-busca", "livro-clique", "video-play",
]);

/** Remove query/hash e segmentos que parecem id/e-mail/token. */
export function sanitizePath(raw: string): string {
  const path = raw.split(/[?#]/)[0] || "/";
  const clean = path.split("/").map((segment) => {
    if (!segment) return segment;
    if (segment.includes("@")) return ":oculto";
    if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(segment)) return ":id";
    if (/^\d{4,}$/.test(segment)) return ":id";
    if (/^[A-Za-z0-9_-]{24,}$/.test(segment)) return ":id";
    return segment.slice(0, 60);
  }).join("/");
  return clean.startsWith("/") ? clean : `/${clean}`;
}

export function sanitizeEvent(raw: string): string | null {
  return ALLOWED_EVENTS.has(raw) ? raw : null;
}

export type GoatCounterConfig = {
  endpoint: string; scriptUrl: string; path: string;
} | null;

export function goatCounterConfig(
  path: string,
  env: Env = process.env,
  doNotTrack: boolean = false,
): GoatCounterConfig {
  if (doNotTrack || !keyedEnabled("goatcounter", env)) return null;
  const code = env.GOATCOUNTER_SITE_CODE!.trim();
  if (!/^[a-z0-9-]{2,40}$/.test(code)) return null;
  return {
    endpoint: `https://${code}.goatcounter.com/count`,
    scriptUrl: "https://gc.zgo.at/count.js",
    path: sanitizePath(path),
  };
}
