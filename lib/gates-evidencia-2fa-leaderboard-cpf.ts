/**
 * Gates aprovados por Anderson em 24/12/2026 (recomendadas) — evidência de
 * certificado, 2FA, leaderboard e CPF. Nada aqui coleta dado novo, expõe
 * ranking, bloqueia emissão de certificado ou altera autenticação.
 *
 * Invariantes (travadas por teste):
 * - Todos os gates seguem `enabled: false`: evidência só em sombra (D4-A),
 *   leaderboard desligado, coleta de CPF novo pausada, sem TOTP novo.
 * - Evidência pode ser avaliada em sombra (shadow), mas NUNCA autoriza emissão
 *   enquanto o gate estiver fechado. Nota vazia (null) nunca vira 0.
 * - 2FA: Google = 2FA da conta Google; e-mail/senha = sem TOTP próprio
 *   (sem toggle falso, sem etapa nova no login, sem enfraquecer auth).
 * - Leaderboard: sem tela, sem rota útil, sem nome/XP/medalha de terceiro.
 * - CPF: nenhum CPF novo/alterado é aceito; só apagar ou manter o já gravado.
 *   Finalidade/visibilidade/retenção continuam null (não inventadas).
 */

export const GATE_STATUS = "APROVADO_RECOMENDADAS_20261224" as const;

/* ------------------------------------------------------------------ */
/* 1) Evidência do certificado A1 (D4-A aprovada só em sombra)        */
/* ------------------------------------------------------------------ */

export const CERTIFICATE_EVIDENCE_GATE = {
  id: "certificado-evidencia-a1",
  status: GATE_STATUS,
  enabled: false,
  /** D4-A aprovada para avaliação em sombra; emissão não muda. */
  recommended: {
    totalUnits: 12,
    minUnitsWithSpeakingAndWritingCorrected: 9,
    finalExamRequired: true,
    /** Sem nota mínima eliminatória única na recomendada. */
    finalExamMinScore: null as number | null,
    minParticipationPercent: 75,
  },
  /** Assinatura de Anderson continua pendente dele mandar. */
  signaturePending: true,
} as const;

export interface UnitEvidence {
  /** 1..12 */
  unit: number;
  speakingCorrected: boolean;
  writingCorrected: boolean;
}

export interface CertificateEvidenceInput {
  units: readonly UnitEvidence[];
  finalExam: {
    taken: boolean;
    /** null = realizada sem nota lançada. Nunca converter para 0. */
    score: number | null;
  };
  participation: {
    /** Presentes + atrasados (regra vigente: justificado conta como falta). */
    attended: number;
    /** Encontros ao vivo com chamada registrada. */
    total: number;
  };
}

export interface CertificateEvidenceResult {
  gateEnabled: false;
  /** Sempre false enquanto o gate estiver fechado, mesmo com evidência completa. */
  issuanceAllowed: false;
  /** Avaliação em sombra da recomendada D4-A (não é aprovação nem emissão). */
  evidenceMeetsRecommended: boolean;
  unitsWithBothCorrected: number;
  unitsRequired: number;
  finalExamTaken: boolean;
  /** Ecoa a nota como veio: null continua null, nunca 0. */
  finalExamScore: number | null;
  /** null quando não há encontro registrado (indeterminado, não é 0% nem 100%). */
  participationPercent: number | null;
  missing: string[];
}

export function evaluateCertificateEvidence(
  input: CertificateEvidenceInput,
): CertificateEvidenceResult {
  const rec = CERTIFICATE_EVIDENCE_GATE.recommended;

  // Unidades distintas e válidas (1..12); duplicata não infla a contagem.
  const bothByUnit = new Map<number, boolean>();
  for (const u of input.units) {
    if (!Number.isInteger(u.unit) || u.unit < 1 || u.unit > rec.totalUnits) continue;
    const both = u.speakingCorrected === true && u.writingCorrected === true;
    bothByUnit.set(u.unit, (bothByUnit.get(u.unit) ?? false) || both);
  }
  const unitsWithBothCorrected = [...bothByUnit.values()].filter(Boolean).length;

  const missing: string[] = [];
  if (unitsWithBothCorrected < rec.minUnitsWithSpeakingAndWritingCorrected) {
    missing.push(
      `unidades com speaking+writing corrigidos: ${unitsWithBothCorrected}/${rec.minUnitsWithSpeakingAndWritingCorrected}`,
    );
  }

  const finalExamTaken = input.finalExam.taken === true;
  if (rec.finalExamRequired && !finalExamTaken) missing.push("prova final não realizada");
  // Nota vazia não reprova nem vira 0; nota presente só reprovaria se um dia
  // Anderson aprovar nota mínima (hoje finalExamMinScore é null).
  const score = input.finalExam.score;
  if (
    finalExamTaken &&
    rec.finalExamMinScore !== null &&
    score !== null &&
    score < rec.finalExamMinScore
  ) {
    missing.push("nota da prova final abaixo do mínimo aprovado");
  }

  const { attended, total } = input.participation;
  const participationPercent =
    Number.isFinite(attended) && Number.isFinite(total) && total > 0
      ? (Math.max(0, Math.min(attended, total)) / total) * 100
      : null;
  if (participationPercent === null) {
    missing.push("participação indeterminada (nenhum encontro ao vivo registrado)");
  } else if (participationPercent < rec.minParticipationPercent) {
    // Comparação exata, sem arredondar 74,9% para 75%.
    missing.push(
      `participação ${participationPercent.toFixed(1)}% abaixo de ${rec.minParticipationPercent}%`,
    );
  }

  return {
    gateEnabled: false,
    issuanceAllowed: false,
    evidenceMeetsRecommended: missing.length === 0,
    unitsWithBothCorrected,
    unitsRequired: rec.minUnitsWithSpeakingAndWritingCorrected,
    finalExamTaken,
    finalExamScore: score ?? null,
    participationPercent,
    missing,
  };
}

/* ------------------------------------------------------------------ */
/* 2) 2FA                                                              */
/* ------------------------------------------------------------------ */

export const TWO_FACTOR_GATE = {
  id: "2fa",
  status: GATE_STATUS,
  enabled: false,
  /** TOTP próprio não existe; criá-lo exige migração + etapa no login (gate). */
  ownTotpAvailable: false,
  prerequisites: [
    "migração: segredo TOTP cifrado em repouso (nunca em claro, nunca no cliente)",
    "códigos de recuperação de uso único, guardados só como hash",
    "etapa de verificação no login por credenciais, com rate limit e bloqueio progressivo",
    "fluxo de ativação/desativação com reautenticação e revogação de sessões",
    "decisão expressa de Anderson: opcional ou obrigatório, e para quais papéis",
  ],
} as const;

export type TwoFactorState =
  | {
      provider: "google";
      mode: "google-account";
      ownTotpAvailable: false;
      enrollmentAllowed: false;
      loginStepRequired: false;
      message: string;
    }
  | {
      provider: "credentials" | "unknown";
      mode: "unavailable";
      ownTotpAvailable: false;
      enrollmentAllowed: false;
      loginStepRequired: false;
      message: string;
    };

/**
 * Estado honesto do 2FA por provedor. Nunca finge toggle, nunca exige etapa
 * que não existe e nunca relaxa o login atual (fail-closed no desconhecido).
 */
export function twoFactorState(provider: string | null | undefined): TwoFactorState {
  if (provider === "google") {
    return {
      provider: "google",
      mode: "google-account",
      ownTotpAvailable: false,
      enrollmentAllowed: false,
      loginStepRequired: false,
      message:
        "Sua conta entra pelo Google, então o 2FA é o da sua conta Google. Ative ou confira em myaccount.google.com.",
    };
  }
  return {
    provider: provider === "credentials" ? "credentials" : "unknown",
    mode: "unavailable",
    ownTotpAvailable: false,
    enrollmentAllowed: false,
    loginStepRequired: false,
    message:
      "O 2FA próprio do site ainda não está disponível para contas de e-mail e senha. Use uma senha única e encerre as sessões se desconfiar de acesso indevido.",
  };
}

/* ------------------------------------------------------------------ */
/* 3) Leaderboard / ranking                                            */
/* ------------------------------------------------------------------ */

export const LEADERBOARD_GATE = {
  id: "leaderboard",
  status: GATE_STATUS,
  enabled: false,
  /** Sem ranking público e sem ranking entre colegas enquanto o gate fechar. */
  visibility: "none",
  prerequisites: [
    "decisão expressa: exibir (para quem) ou aposentar a rota /api/leaderboard",
    "privacidade e menores: opt-in, nome de exibição, turmas com poucos alunos",
    "medalhas/perfis estáveis antes de comparar pessoas (gate de medalhas)",
    "projeção mínima: nunca e-mail, CPF, telefone ou ID interno de terceiro",
  ],
} as const;

export interface LeaderboardRowLike {
  userId?: unknown;
  name?: unknown;
  totalXp?: unknown;
  streakDays?: unknown;
  medalsCount?: unknown;
}

/**
 * Com o gate fechado, a projeção é sempre vazia — mesmo que existam linhas,
 * opt-in ou pedido explícito. Quem chama deve responder como rota desligada
 * (404, no-store) antes de consultar o banco.
 */
export function projectLeaderboard(
  _rows: readonly LeaderboardRowLike[],
): readonly never[] {
  return new Array<never>(0);
}

/* ------------------------------------------------------------------ */
/* 4) CPF (LGPD)                                                       */
/* ------------------------------------------------------------------ */

export const CPF_GATE = {
  id: "cpf-lgpd",
  status: GATE_STATUS,
  enabled: false,
  /** Nenhum CPF novo é coletado enquanto finalidade não for decidida. */
  collectNewCpf: false,
  optional: true,
  maskedDisplay: "***.***.***-XX",
  /** Não inventados: decisão de Anderson (gate LGPD). */
  purpose: null as string | null,
  visibility: null as string | null,
  retention: null as string | null,
  prerequisites: [
    "finalidade do CPF (e se ele continua sendo coletado)",
    "quem pode ver o CPF inteiro, mascarado ou nunca (aluno, professor, admin)",
    "prazo de retenção e o que acontece na exclusão da conta",
    "texto de ajuda/privacidade aprovado, sem finalidade presumida",
  ],
} as const;

export function maskCpf(value: string | null | undefined): string | null {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length !== 11) return null;
  return `***.***.***-${digits.slice(9)}`;
}

export type CpfUpdateDecision =
  | { action: "clear"; cpf: null }
  | { action: "keep"; cpf: undefined }
  | { action: "reject-new-collection"; cpf: undefined; error: string };

/**
 * Regra neutra enquanto o gate LGPD estiver fechado:
 * - campo ausente ou igual ao já gravado  -> manter (não reenvia, não sobrescreve);
 * - vazio/null                            -> apagar (direito do aluno, sempre);
 * - valor novo ou alterado                -> recusar (não coletar CPF novo).
 * Correção de CPF gravado errado fica para decisão/manual de Anderson,
 * não para coleta silenciosa nova.
 */
export function decideCpfUpdate(args: {
  /** CPF já gravado (formatado ou só dígitos), ou null. */
  existing: string | null | undefined;
  /** Valor enviado; undefined = campo ausente no corpo. */
  incoming: string | null | undefined;
}): CpfUpdateDecision {
  if (args.incoming === undefined) return { action: "keep", cpf: undefined };
  if (args.incoming === null || args.incoming.trim().length === 0) {
    return { action: "clear", cpf: null };
  }
  const incomingDigits = args.incoming.replace(/\D/g, "");
  const existingDigits = (args.existing ?? "").replace(/\D/g, "");
  if (incomingDigits.length === 11 && incomingDigits === existingDigits) {
    return { action: "keep", cpf: undefined };
  }
  return {
    action: "reject-new-collection",
    cpf: undefined,
    error:
      "A coleta de CPF está pausada enquanto a finalidade não é definida. Você pode deixar o campo em branco ou apagar o valor já gravado.",
  };
}
