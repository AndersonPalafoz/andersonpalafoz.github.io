/**
 * ESA estrutural (Fase 5 do plano de habilidades, 23/12/2026).
 *
 * Engage → Study → Activate vira dado (`esaStage` na atividade/aula), não só
 * promessa de marketing. Lacuna de etapa avisa o professor e NÃO trava o
 * aluno. Evidência mínima para concluir é configurável e, por padrão,
 * desligada: nada aqui trava conclusão nem certificado sem decisão de
 * Anderson (D-E1).
 */

export const ESA_STAGES = ["engage", "study", "activate"] as const;
export type EsaStage = (typeof ESA_STAGES)[number];

export const ESA_STAGE_INFO: Record<
  EsaStage,
  { label: string; short: string; description: string }
> = {
  engage: {
    label: "Engage — Aquecimento",
    short: "Engage",
    description: "Pergunta ou contexto que conecta o tema à sua realidade.",
  },
  study: {
    label: "Study — Estudo em contexto",
    short: "Study",
    description: "A forma aparece em contexto, com prática guiada.",
  },
  activate: {
    label: "Activate — Uso real",
    short: "Activate",
    description: "Você usa o inglês falando ou escrevendo, em situação real.",
  },
};

export function parseEsaStage(value: unknown): EsaStage | null {
  return typeof value === "string" && (ESA_STAGES as readonly string[]).includes(value)
    ? (value as EsaStage)
    : null;
}

/**
 * Etapa declarada manda; sem declaração, infere pelo tipo da atividade só
 * para exibição/checklist — o dado continua nulo até o professor declarar.
 */
export function inferEsaStage(activityType: string): EsaStage {
  if (activityType === "speaking" || activityType === "writing") return "activate";
  return "study";
}

export type EsaActivityLike = {
  type: string;
  esaStage?: string | null;
  metadata?: unknown;
};

export function activityEsaStage(activity: EsaActivityLike): { stage: EsaStage; declared: boolean } {
  const declared =
    parseEsaStage(activity.esaStage) ??
    parseEsaStage(
      activity.metadata && typeof activity.metadata === "object"
        ? (activity.metadata as Record<string, unknown>).esaStage
        : null,
    );
  return declared
    ? { stage: declared, declared: true }
    : { stage: inferEsaStage(activity.type), declared: false };
}

export type EsaChecklist = {
  present: EsaStage[];
  /** Etapas sem nenhuma atividade — lacuna para o professor, não trava aluno. */
  missing: EsaStage[];
  undeclaredCount: number;
  complete: boolean;
};

export function esaChecklist(activities: EsaActivityLike[]): EsaChecklist {
  const present = new Set<EsaStage>();
  let undeclaredCount = 0;
  for (const activity of activities) {
    const { stage, declared } = activityEsaStage(activity);
    present.add(stage);
    if (!declared) undeclaredCount += 1;
  }
  const missing = ESA_STAGES.filter((stage) => !present.has(stage));
  return {
    present: ESA_STAGES.filter((stage) => present.has(stage)),
    missing,
    undeclaredCount,
    complete: missing.length === 0,
  };
}

/** Agrupa atividades na ordem visual Engage → Study → Activate. */
export function groupByEsaStage<T extends EsaActivityLike>(activities: T[]) {
  return ESA_STAGES.map((stage) => ({
    stage,
    activities: activities.filter((activity) => activityEsaStage(activity).stage === stage),
  }));
}

/* ------------------------------------------------------------------ */
/* Evidência mínima configurável (desligada por padrão)                */
/* ------------------------------------------------------------------ */

export const EVIDENCE_KINDS = ["reflection", "speaking", "writing", "listening", "quiz"] as const;
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

export type EvidenceConfig = {
  /** Só trava conclusão quando Anderson/professor ligar explicitamente. */
  required: boolean;
  kinds: EvidenceKind[];
};

export const DEFAULT_EVIDENCE_CONFIG: EvidenceConfig = { required: false, kinds: [] };

export function parseEvidenceConfig(value: unknown): EvidenceConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_EVIDENCE_CONFIG };
  }
  const record = value as Record<string, unknown>;
  const kinds = Array.isArray(record.kinds)
    ? record.kinds.filter(
        (kind): kind is EvidenceKind =>
          typeof kind === "string" && (EVIDENCE_KINDS as readonly string[]).includes(kind),
      )
    : [];
  return { required: record.required === true && kinds.length > 0, kinds };
}

export function evaluateEvidence(
  config: EvidenceConfig,
  provided: Partial<Record<EvidenceKind, boolean>>,
): { canComplete: boolean; missing: EvidenceKind[] } {
  if (!config.required) return { canComplete: true, missing: [] };
  const missing = config.kinds.filter((kind) => !provided[kind]);
  return { canComplete: missing.length === 0, missing };
}

/* ------------------------------------------------------------------ */
/* Pilotos D1–D6: moldes de sessão, sem conteúdo/preço inventados      */
/* ------------------------------------------------------------------ */

export type PilotSessionTemplate = {
  title: string;
  /** O que Anderson preenche; molde não inventa conteúdo nem preço. */
  fillIn: string[];
  steps: Array<{ esaStage: EsaStage; prompt: string }>;
  reflectionPrompt: string;
};

export type PilotTemplate = {
  key: "tradicional-comecar-do-zero" | "esp-trabalho-entrevista";
  label: string;
  audience: string;
  /** Preço segue a regra da modalidade vigente — nunca definido aqui. */
  priceNote: string;
  needsAnalysisFields?: string[];
  sessions: PilotSessionTemplate[];
};

const placeholder = (what: string) => `[Anderson preenche: ${what}]`;

export const PILOT_TEMPLATES: PilotTemplate[] = [
  {
    key: "tradicional-comecar-do-zero",
    label: "Piloto tradicional — começar do zero",
    audience: "Adulto iniciante (A1) em curso tradicional.",
    priceNote: "Preço pela regra da modalidade vigente; molde não define valor.",
    sessions: [
      {
        title: "Sessão 1 (molde) — apresentação pessoal",
        fillIn: ["tema e vocabulário da sessão", "material do aluno", "material do professor/gabarito"],
        steps: [
          { esaStage: "engage", prompt: placeholder("pergunta de abertura ligada à vida do aluno") },
          { esaStage: "study", prompt: placeholder("forma em contexto + prática guiada") },
          { esaStage: "activate", prompt: placeholder("tarefa de fala ou escrita usando a forma") },
        ],
        reflectionPrompt: "O que você já consegue dizer em inglês depois desta sessão?",
      },
    ],
  },
  {
    key: "esp-trabalho-entrevista",
    label: "Piloto ESP — trabalho e entrevista",
    audience: "Adulto que precisa de inglês para trabalho/entrevista (ESP).",
    priceNote: "Preço pela regra da modalidade vigente; molde não define valor.",
    needsAnalysisFields: [
      "cargo/área alvo",
      "situações de uso (entrevista, reunião, e-mail)",
      "prazo ou data da entrevista, se houver",
      "o que já consegue fazer em inglês hoje",
    ],
    sessions: [
      {
        title: "Sessão 1 (molde) — apresentar-se profissionalmente",
        fillIn: ["situação-alvo da análise de necessidades", "material do aluno", "material do professor/gabarito"],
        steps: [
          { esaStage: "engage", prompt: placeholder("contexto real de trabalho do aluno") },
          { esaStage: "study", prompt: placeholder("frases e forma úteis na situação-alvo") },
          { esaStage: "activate", prompt: placeholder("simulação curta (fala ou escrita)") },
        ],
        reflectionPrompt: "Qual frase desta sessão você usaria primeiro no trabalho?",
      },
    ],
  },
];
