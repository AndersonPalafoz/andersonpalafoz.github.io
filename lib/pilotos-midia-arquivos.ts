/**
 * Arquivos binários dos pilotos (molde não aprovado, só professor).
 *
 * Os 8 binários do pacote de 24/12/2026 (5 MP3, 2 MP4, 1 JPG CC BY)
 * vivem codificados em base64 em `lib/pilotos-midia-binarios/` porque o
 * conector GitHub só envia texto UTF-8. Este módulo é server-only: só a
 * rota autenticada `/api/professor/pilotos-midia/[id]` importa daqui,
 * depois de `requireTeacherOrAdmin`. Nada vai para `public/`, para o
 * payload do aluno ou para componente de cliente — o molde continua sem
 * aprovação, sem preço e sem liberação ao aluno. Bytes e sha256 de cada
 * arquivo conferem com o registro em `lib/pilotos-midia-licenciada.ts`
 * (teste dedicado decodifica e confere os 8).
 */

export type PilotMediaFile = {
  fileName: string;
  contentType: string;
  load: () => Promise<Buffer>;
};

const decode = (base64: string) => Buffer.from(base64, "base64");

export const PILOT_MEDIA_FILES: Record<string, PilotMediaFile> = {
  "A1-AUD-1": {
    fileName: "a1-aud-1-apresentacao.mp3",
    contentType: "audio/mpeg",
    load: async () => decode((await import("./pilotos-midia-binarios/a1-aud-1-apresentacao")).base64),
  },
  "A1-AUD-2": {
    fileName: "a1-aud-2-palavras.mp3",
    contentType: "audio/mpeg",
    load: async () => decode((await import("./pilotos-midia-binarios/a1-aud-2-palavras")).base64),
  },
  "ESP-AUD-1": {
    fileName: "esp-aud-1-entrevista.mp3",
    contentType: "audio/mpeg",
    load: async () => decode((await import("./pilotos-midia-binarios/esp-aud-1-entrevista")).base64),
  },
  "ESP-AUD-2": {
    fileName: "esp-aud-2-palavras.mp3",
    contentType: "audio/mpeg",
    load: async () => decode((await import("./pilotos-midia-binarios/esp-aud-2-palavras")).base64),
  },
  "AMB-1": {
    fileName: "ambiente-sala-aula-20s.mp3",
    contentType: "audio/mpeg",
    load: async () => decode((await import("./pilotos-midia-binarios/ambiente-sala-aula-20s")).base64),
  },
  "A1-VID-1": {
    fileName: "a1-video-apresentacao.mp4",
    contentType: "video/mp4",
    load: async () => decode((await import("./pilotos-midia-binarios/a1-video-apresentacao")).base64),
  },
  "ESP-VID-1": {
    fileName: "esp-video-entrevista.mp4",
    contentType: "video/mp4",
    load: async () => decode((await import("./pilotos-midia-binarios/esp-video-entrevista")).base64),
  },
  "ESP-IMG-1": {
    fileName: "esp-img-1-job-interview-720.jpg",
    contentType: "image/jpeg",
    load: async () => decode((await import("./pilotos-midia-binarios/esp-img-1-job-interview-720")).base64),
  },
};

/**
 * Intervalo `Range` de uma faixa só (`bytes=inicio-fim`, `bytes=inicio-`
 * ou `bytes=-sufixo`), para o player de áudio/vídeo avançar e retomar no
 * celular sem baixar o arquivo inteiro de novo. Retorna null quando não
 * há Range válido de faixa única (serve o arquivo inteiro) e "invalid"
 * quando a faixa pedida está fora do arquivo (416).
 */
export function parseSingleRange(
  header: string | null,
  total: number,
): { start: number; end: number } | null | "invalid" {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;
  if (match[1] === "") {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return "invalid";
    return { start: Math.max(0, total - suffix), end: total - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] === "" ? total - 1 : Number(match[2]);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= total) {
    return "invalid";
  }
  return { start, end: Math.min(end, total - 1) };
}
