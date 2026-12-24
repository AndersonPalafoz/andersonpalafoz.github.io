/**
 * LanguageTool (Fase 4) — preparado, DESLIGADO por padrão.
 *
 * Só funciona se Anderson ligar `LANGUAGETOOL_OPT_IN_ENABLED=true` E o aluno
 * consentir explicitamente no envio (opt-in por texto). Sem isso, nenhum
 * texto sai do site. Quando ligado: limite de tamanho, no máximo 3
 * apontamentos por vez e nunca nota/avaliação — é apoio de revisão, não
 * correção do professor. A API pública gratuita tem limites de uso; em
 * falha/limite, degrada com aviso honesto.
 */

export const LANGUAGETOOL_MAX_CHARS = 3000;
export const LANGUAGETOOL_MAX_HINTS = 3;

export function isLanguageToolEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.LANGUAGETOOL_OPT_IN_ENABLED === "true";
}

export type LanguageHint = { message: string; excerpt: string; suggestion: string | null };

export function parseLanguageToolMatches(payload: unknown, text: string): LanguageHint[] {
  const matches = (payload as { matches?: unknown[] })?.matches;
  if (!Array.isArray(matches)) return [];
  const hints: LanguageHint[] = [];
  for (const item of matches) {
    if (hints.length >= LANGUAGETOOL_MAX_HINTS) break;
    const match = item as {
      message?: unknown;
      offset?: unknown;
      length?: unknown;
      replacements?: Array<{ value?: unknown }>;
    };
    if (typeof match.message !== "string") continue;
    const offset = Number(match.offset);
    const length = Number(match.length);
    const excerpt =
      Number.isInteger(offset) && Number.isInteger(length) && length > 0
        ? text.slice(offset, offset + length).slice(0, 80)
        : "";
    const suggestion =
      typeof match.replacements?.[0]?.value === "string"
        ? (match.replacements[0].value as string).slice(0, 80)
        : null;
    hints.push({ message: match.message.slice(0, 300), excerpt, suggestion });
  }
  return hints;
}

export async function checkWithLanguageTool(
  text: string,
): Promise<{ ok: true; hints: LanguageHint[] } | { ok: false; error: string }> {
  if (!isLanguageToolEnabled()) {
    return { ok: false, error: "A revisão automática está desligada. Seu texto não foi enviado para fora do site." };
  }
  if (!text.trim() || text.length > LANGUAGETOOL_MAX_CHARS) {
    return {
      ok: false,
      error: `Envie um trecho de até ${LANGUAGETOOL_MAX_CHARS.toLocaleString("pt-BR")} caracteres para a revisão automática.`,
    };
  }
  try {
    const response = await fetch("https://api.languagetool.org/v2/check", {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ text, language: "en-US" }).toString(),
    });
    if (!response.ok) {
      return { ok: false, error: "A revisão automática gratuita está indisponível agora. Tente de novo mais tarde." };
    }
    return { ok: true, hints: parseLanguageToolMatches(await response.json(), text) };
  } catch {
    return { ok: false, error: "A revisão automática gratuita está indisponível agora. Tente de novo mais tarde." };
  }
}
