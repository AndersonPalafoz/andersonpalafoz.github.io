/**
 * CMUdict (BSD-2-Clause, © Carnegie Mellon University) + Leipzig Corpora
 * Collection (CC BY 4.0). São DADOS para baixar uma vez e servir do nosso
 * servidor — nunca chamada por aluno, nunca texto de aluno para fora.
 * Este módulo só parseia/consulta; o download pinado dos arquivos é passo
 * de build aprovado por Anderson (ver docs/DECISOES-CADASTRO.md), com os
 * avisos de licença guardados junto dos dados.
 */
export const CMUDICT_CREDIT =
  "Pronúncia: CMU Pronouncing Dictionary © Carnegie Mellon University (BSD-2-Clause).";
export const LEIPZIG_CREDIT =
  "Frequência e exemplos: Leipzig Corpora Collection (CC BY 4.0).";

const ARPABET_IPA: Record<string, string> = {
  AA: "ɑ", AE: "æ", AH: "ʌ", AO: "ɔ", AW: "aʊ", AY: "aɪ", B: "b",
  CH: "tʃ", D: "d", DH: "ð", EH: "ɛ", ER: "ɝ", EY: "eɪ", F: "f",
  G: "ɡ", HH: "h", IH: "ɪ", IY: "i", JH: "dʒ", K: "k", L: "l",
  M: "m", N: "n", NG: "ŋ", OW: "oʊ", OY: "ɔɪ", P: "p", R: "r",
  S: "s", SH: "ʃ", T: "t", TH: "θ", UH: "ʊ", UW: "u", V: "v",
  W: "w", Y: "j", Z: "z", ZH: "ʒ",
};
const VOWELS = new Set(["AA","AE","AH","AO","AW","AY","EH","ER","EY",
  "IH","IY","OW","OY","UH","UW"]);

export type Pronunciation = {
  word: string; arpabet: string[]; ipa: string;
  syllables: number; stressPattern: string; credit: string;
};

/** Linha CMUdict: "HELLO  HH AH0 L OW1" (variantes HELLO(2) ignoradas). */
export function parseCmudict(text: string): Map<string, Pronunciation> {
  const out = new Map<string, Pronunciation>();
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith(";;;")) continue;
    const [rawWord, ...phones] = line.trim().split(/\s+/);
    if (!rawWord || phones.length === 0 || /\(\d+\)$/.test(rawWord)) continue;
    const word = rawWord.toLocaleLowerCase("en-US");
    if (out.has(word)) continue;
    const parts: string[] = []; let syllables = 0; let stress = "";
    let onsetStart = 0; // início das consoantes da sílaba atual
    for (const phone of phones) {
      const base = phone.replace(/[0-2]$/, "");
      const mark = phone.match(/([0-2])$/)?.[1];
      if (VOWELS.has(base)) {
        syllables += 1;
        stress += mark ?? "0";
        // Tônica vai antes da sílaba (consoantes de ataque incluídas).
        if (mark === "1") parts.splice(onsetStart, 0, "ˈ");
        if (mark === "2") parts.splice(onsetStart, 0, "ˌ");
        parts.push(base === "AH" && mark === "0" ? "ə" : ARPABET_IPA[base] ?? "");
        onsetStart = parts.length;
      } else {
        parts.push(ARPABET_IPA[base] ?? "");
      }
    }
    out.set(word, { word, arpabet: phones, ipa: `/${parts.join("")}/`,
      syllables, stressPattern: stress, credit: CMUDICT_CREDIT });
  }
  return out;
}

/** Leipzig *_words.txt: "id<TAB>palavra<TAB>frequência". */
export function parseLeipzigFrequencies(
  text: string,
): Map<string, { frequency: number; band: string; credit: string }> {
  const rows: { word: string; frequency: number }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split("\t");
    if (parts.length < 3) continue;
    const word = parts[1].trim().toLocaleLowerCase("en-US");
    const frequency = Number(parts[2]);
    if (/^[a-z][a-z'-]*$/.test(word) && Number.isFinite(frequency)) {
      rows.push({ word, frequency });
    }
  }
  rows.sort((a, b) => b.frequency - a.frequency);
  const out = new Map<string, { frequency: number; band: string; credit: string }>();
  rows.forEach((row, i) => {
    const band = i < 1000 ? "muito comum (top 1.000)"
      : i < 3000 ? "comum (top 3.000)"
      : i < 10000 ? "intermediária (top 10.000)" : "menos comum";
    if (!out.has(row.word)) {
      out.set(row.word, { frequency: row.frequency, band, credit: LEIPZIG_CREDIT });
    }
  });
  return out;
}

/**
 * Frase de exemplo Leipzig segura p/ aluno: curta, sem URL/e-mail/número
 * longo e contendo a palavra. Revisão do professor continua valendo:
 * exemplo de corpus nunca publica sozinho em material pago.
 */
export function pickExampleSentence(
  sentences: string[], word: string,
): string | null {
  const target = word.toLocaleLowerCase("en-US");
  for (const raw of sentences) {
    const s = raw.replace(/\s+/g, " ").trim();
    if (s.length < 20 || s.length > 160) continue;
    if (/https?:|www\.|@|\d{4,}/.test(s)) continue;
    if (!new RegExp(`\\b${target.replace(/[-']/g, "\\$&")}\\b`, "i").test(s)) continue;
    return s;
  }
  return null;
}
