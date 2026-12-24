/**
 * Normalização de mime de áudio gravado no navegador.
 *
 * Chrome/Android (Galaxy A14) grava `audio/webm;codecs=opus`; Safari grava
 * `audio/mp4`. O parâmetro `;codecs=...` não muda o formato do arquivo e
 * não pode fazer o servidor recusar a gravação: cliente e servidor
 * normalizam para o mime base antes de validar, e a conferência do
 * conteúdo (assinatura dos bytes) continua obrigatória no servidor.
 */

export const SUPPORTED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
  "audio/mp4",
] as const;

export type SupportedAudioMimeType = (typeof SUPPORTED_AUDIO_MIME_TYPES)[number];

const MIME_ALIASES: Record<string, SupportedAudioMimeType> = {
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/mp3": "audio/mpeg",
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
};

const EXTENSION_BY_MIME: Record<SupportedAudioMimeType, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/mp4": "mp4",
};

/** Remove parâmetros (`;codecs=opus`), espaços e caixa; aplica aliases conhecidos. */
export function normalizeAudioMimeType(value: string | null | undefined): string {
  if (!value) return "";
  const base = value.split(";")[0].trim().toLowerCase();
  return MIME_ALIASES[base] ?? base;
}

export function isSupportedAudioMimeType(
  value: string | null | undefined,
): value is SupportedAudioMimeType {
  return (SUPPORTED_AUDIO_MIME_TYPES as readonly string[]).includes(
    normalizeAudioMimeType(value),
  );
}

/** Extensão real do arquivo a partir do mime normalizado (nunca fixa `.webm`). */
export function audioExtensionForMimeType(value: string | null | undefined): string {
  const normalized = normalizeAudioMimeType(value);
  return isSupportedAudioMimeType(normalized) ? EXTENSION_BY_MIME[normalized] : "bin";
}

/** Nome de arquivo coerente com o formato gravado, ex.: `speaking-123.mp4` no Safari. */
export function audioFileName(prefix: string, mimeType: string | null | undefined): string {
  return `${prefix}-${Date.now()}.${audioExtensionForMimeType(mimeType)}`;
}
