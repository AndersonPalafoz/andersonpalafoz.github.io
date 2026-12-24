/**
 * Gates das APIs gratuitas (23/12/2026).
 * Regras duras: chave só no servidor (nunca NEXT_PUBLIC_*), adaptador com
 * cadastro nasce DESLIGADO e só liga com três condições juntas:
 *   1) APIS_GATE_ANDERSON=aprovado   (Anderson cadastrou e aprovou)
 *   2) <PROVEDOR>_ENABLED=true
 *   3) chave presente em env server-only
 * Sem chave (OpenDictionary, GDELT, Gutendex, Open Library, Openverse)
 * liga por padrão, com kill-switch APIS_KEYLESS_ENABLED=false.
 */
export type Env = Record<string, string | undefined>;

export function assertServerOnly(): void {
  if (typeof window !== "undefined") {
    throw new Error("lib/apis é server-only: chaves nunca vão ao cliente.");
  }
}

const truthy = (v: string | undefined) => v === "true" || v === "1";

export function keylessEnabled(env: Env = process.env): boolean {
  return env.APIS_KEYLESS_ENABLED !== "false";
}

export type KeyedProvider =
  | "currents" | "geoapify" | "pixabay" | "brevo" | "mailjet" | "goatcounter";

const KEY_ENV: Record<KeyedProvider, string[]> = {
  currents: ["CURRENTS_API_KEY"],
  geoapify: ["GEOAPIFY_API_KEY"],
  pixabay: ["PIXABAY_API_KEY"],
  brevo: ["BREVO_API_KEY", "BREVO_FROM_EMAIL"],
  mailjet: ["MAILJET_API_KEY", "MAILJET_API_SECRET", "MAILJET_FROM_EMAIL"],
  // Código do site GoatCounter não é segredo, mas exige cadastro: mesmo gate.
  goatcounter: ["GOATCOUNTER_SITE_CODE"],
};

export function keyedEnabled(
  provider: KeyedProvider,
  env: Env = process.env,
): boolean {
  if (env.APIS_GATE_ANDERSON !== "aprovado") return false;
  if (!truthy(env[`${provider.toUpperCase()}_ENABLED`])) return false;
  return KEY_ENV[provider].every((name) => Boolean(env[name]?.trim()));
}

export function providerKey(
  provider: KeyedProvider,
  env: Env = process.env,
): string | null {
  assertServerOnly();
  if (!keyedEnabled(provider, env)) return null;
  return env[KEY_ENV[provider][0]]!.trim();
}

/** Nomes de env server-only (documentação/teste: nenhum pode ser NEXT_PUBLIC_). */
export const SERVER_ONLY_ENV = [
  "APIS_GATE_ANDERSON", "APIS_KEYLESS_ENABLED", "APIS_IP_HASH_SALT",
  "ALTCHA_HMAC_SECRET",
  ...Object.values(KEY_ENV).flat(),
  "CURRENTS_ENABLED", "GEOAPIFY_ENABLED", "PIXABAY_ENABLED",
  "BREVO_ENABLED", "MAILJET_ENABLED", "GOATCOUNTER_ENABLED",
] as const;
