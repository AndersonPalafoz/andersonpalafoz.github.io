// Teste de nível rápido (autoavaliação) — 10 perguntas de múltipla escolha, A1–B2.
// O resultado é indicativo e não substitui um exame oficial nem uma avaliação
// em aula. As perguntas são originais, escritas para este site.

export type LevelTestQuestion = {
  id: number;
  level: "A1" | "A2" | "B1" | "B2";
  prompt: string;
  options: string[];
  answer: number;
};

export const LEVEL_TEST_QUESTIONS: LevelTestQuestion[] = [
  {
    id: 1,
    level: "A1",
    prompt: "Complete: She ___ a teacher.",
    options: ["is", "are", "am", "be"],
    answer: 0,
  },
  {
    id: 2,
    level: "A1",
    prompt: "Choose the correct word: I drink water from a ___.",
    options: ["glass", "plate", "chair", "shoe"],
    answer: 0,
  },
  {
    id: 3,
    level: "A2",
    prompt: "Complete: They ___ to school every day.",
    options: ["goes", "go", "going", "went"],
    answer: 1,
  },
  {
    id: 4,
    level: "A2",
    prompt: "Complete: I ___ TV yesterday.",
    options: ["watch", "watches", "watched", "watching"],
    answer: 2,
  },
  {
    id: 5,
    level: "B1",
    prompt: "Complete: If I ___ more time, I would travel more.",
    options: ["have", "had", "has", "having"],
    answer: 1,
  },
  {
    id: 6,
    level: "B1",
    prompt: "Complete: She has lived here ___ 2019.",
    options: ["for", "since", "from", "at"],
    answer: 1,
  },
  {
    id: 7,
    level: "B1",
    prompt: "Choose the correct sentence.",
    options: [
      "I have been working here for five years.",
      "I am working here since five years.",
      "I have worked here since five years ago.",
      "I work here for five years.",
    ],
    answer: 0,
  },
  {
    id: 8,
    level: "B2",
    prompt: "Complete: By the time we arrived, the meeting ___.",
    options: [
      "already started",
      "has already started",
      "had already started",
      "is already starting",
    ],
    answer: 2,
  },
  {
    id: 9,
    level: "B2",
    prompt: "A “straightforward” explanation is one that is…",
    options: [
      "easy to understand",
      "very long and detailed",
      "full of technical words",
      "difficult to believe",
    ],
    answer: 0,
  },
  {
    id: 10,
    level: "B2",
    prompt: "Complete: Despite ___ tired, she finished the report.",
    options: ["be", "been", "being", "is"],
    answer: 2,
  },
];

export type LevelResult = {
  level: "A1" | "A2" | "B1" | "B2";
  title: string;
  description: string;
  nextStep: string;
};

export function levelForScore(score: number, total: number): LevelResult {
  if (score <= 3) {
    return {
      level: "A1",
      title: "Iniciante (A1)",
      description:
        "Você está começando agora: entende frases simples do dia a dia e está construindo a base do inglês.",
      nextStep:
        "O próximo passo é um curso do zero, com frases úteis desde a primeira aula.",
    };
  }
  if (score <= 5) {
    return {
      level: "A2",
      title: "Básico (A2)",
      description:
        "Você já se vira em situações simples — apresentações, rotina, passado e futuro — e está pronto para ampliar o vocabulário.",
      nextStep:
        "O próximo passo é consolidar a base e praticar conversas do dia a dia com frases que você realmente usa.",
    };
  }
  if (score <= 7) {
    return {
      level: "B1",
      title: "Intermediário (B1)",
      description:
        "Você já conversa sobre assuntos conhecidos, conta histórias e entende a ideia principal de textos e áudios.",
      nextStep:
        "O próximo passo é praticar conversa com mais autonomia, inclusive sobre trabalho e viagens.",
    };
  }
  return {
    level: "B2",
    title: "Intermediário-avançado (B2)",
    description:
      "Você já entende textos mais longos, argumenta e se comunica com naturalidade na maior parte das situações.",
    nextStep:
      "O próximo passo é refinar vocabulário e precisão para trabalho e provas, um tema de cada vez.",
  };
}

export function levelTestWhatsAppMessage(result: LevelResult, score: number, total: number): string {
  return `Olá, Anderson!\n\nFiz o teste de nível no seu site: ${score} de ${total} acertos — resultado ${result.title}.\n\nQuero agendar a aula experimental gratuita online de cerca de 30 minutos para confirmar meu nível em conversa. Sei que terças e sábados não entram: pode me dizer os próximos horários disponíveis nos outros dias?`;
}
