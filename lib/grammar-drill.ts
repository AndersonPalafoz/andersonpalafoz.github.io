/**
 * Grammar drill curto (Fase 3) — completar/escolher com feedback imediato.
 *
 * Conteúdo MOLDE/EXEMPLAR genérico e seguro, NÃO aprovado por Anderson
 * item a item (decisão D-G1 do plano). Os guias de gramática existentes
 * não mudam; o drill só aponta para eles/materiais. Trocar os itens
 * pelos aprovados é editar esta lista.
 */

export type GrammarDrillItem = {
  id: string;
  /** Estrutura trabalhada (mostrada no feedback). */
  structure: string;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  /** Link interno para revisar (guia/material/blog). */
  reviewHref: string;
  reviewLabel: string;
};

export const GRAMMAR_DRILL_EXEMPLAR: GrammarDrillItem[] = [
  {
    id: "past-1",
    structure: "Past simple — irregular",
    prompt: "Yesterday I ___ to the market.",
    options: ["go", "went", "goes", "going"],
    answer: 1,
    explanation: "“Yesterday” pede passado: go → went.",
    reviewHref: "/blog/past-simple-conte-sua-historia",
    reviewLabel: "Revisar: Past simple no blog",
  },
  {
    id: "past-2",
    structure: "Past simple — pergunta com did",
    prompt: "___ you see the game last night?",
    options: ["Did", "Do", "Does", "Was"],
    answer: 0,
    explanation: "Pergunta no passado: did + verbo no presente (see).",
    reviewHref: "/blog/past-simple-conte-sua-historia",
    reviewLabel: "Revisar: Past simple no blog",
  },
  {
    id: "past-3",
    structure: "Past simple — negativa com didn't",
    prompt: "I didn't ___ my friend yesterday.",
    options: ["met", "meet", "meets", "meeting"],
    answer: 1,
    explanation: "Depois de didn't, o verbo volta ao presente: meet.",
    reviewHref: "/blog/past-simple-conte-sua-historia",
    reviewLabel: "Revisar: Past simple no blog",
  },
  {
    id: "present-1",
    structure: "Present simple — he/she/it",
    prompt: "She ___ to school every day.",
    options: ["go", "goes", "going", "went"],
    answer: 1,
    explanation: "Rotina com she: verbo + -es (goes).",
    reviewHref: "/materiais",
    reviewLabel: "Revisar: guias em Materiais",
  },
  {
    id: "present-2",
    structure: "Present simple — they",
    prompt: "They ___ English on Mondays.",
    options: ["studies", "study", "studied", "studying"],
    answer: 1,
    explanation: "Com they, o verbo fica na forma base: study.",
    reviewHref: "/materiais",
    reviewLabel: "Revisar: guias em Materiais",
  },
  {
    id: "be-1",
    structure: "Verb to be",
    prompt: "She ___ a teacher.",
    options: ["are", "am", "is", "be"],
    answer: 2,
    explanation: "Com she, o verb to be é is.",
    reviewHref: "/materiais",
    reviewLabel: "Revisar: guias em Materiais",
  },
];

export function gradeDrillItem(item: GrammarDrillItem, chosen: number | null) {
  return { correct: chosen === item.answer, chosen };
}
