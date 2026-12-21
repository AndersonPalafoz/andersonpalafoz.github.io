/**
 * Speaking não recebe nota automática neste site.
 *
 * A gravação é registrada para avaliação do professor. Este helper existe
 * apenas para manter um contrato explícito e honesto com chamadores legados:
 * nenhum score, percentual fonético ou feedback de IA é inventado.
 */

export interface PronunciationAnalysisResult {
  score: null;
  phoneticAccuracy: null;
  intonation: null;
  fluency: null;
  feedback: string;
  suggestions: string[];
}

export async function analyzeSpeakingAudio(
  _audioUrl?: string | null,
  _textContent?: string | null,
): Promise<PronunciationAnalysisResult> {
  return {
    score: null,
    phoneticAccuracy: null,
    intonation: null,
    fluency: null,
    feedback: "Gravação recebida. Aguardando avaliação do professor.",
    suggestions: [],
  };
}
