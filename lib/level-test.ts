// Teste de nível rápido (autoavaliação) — 14 perguntas de múltipla escolha, A1–B2,
// incluindo 2 mini-textos de leitura (A2/B1, molde genérico em revisão).
// O resultado é indicativo e não substitui um exame oficial nem uma avaliação
// em aula. As perguntas são originais, escritas para este site.

export type LevelTestQuestion = {
  id: number;
  /** Nível interno da pergunta — nunca exibido durante o teste. */
  level: "A1" | "A2" | "B1" | "B2";
  prompt: string;
  options: string[];
  answer: number;
  /** Explicação de 1 linha, só na revisão final. */
  explanation: string;
  /** Tema/estrutura, para a revisão apontar onde estudar. */
  topic: string;
  /** Link interno de revisão do tema. */
  reviewHref: string;
  /** Mini-texto de leitura (perguntas de compreensão). */
  passage?: string;
};

export const LEVEL_TEST_QUESTIONS: LevelTestQuestion[] = [
  {
    id: 1,
    level: "A1",
    prompt: "Complete: She ___ a teacher.",
    options: ["is", "are", "am", "be"],
    answer: 0,
    explanation: "Com she, o verb to be é is.",
    topic: "Verb to be",
    reviewHref: "/materiais",
  },
  {
    id: 2,
    level: "A1",
    prompt: "Choose the correct word: I drink water from a ___.",
    options: ["glass", "plate", "chair", "shoe"],
    answer: 0,
    explanation: "Água se bebe num glass (copo).",
    topic: "Vocabulário do dia a dia",
    reviewHref: "/materiais",
  },
  {
    id: 3,
    level: "A2",
    prompt: "Complete: They ___ to school every day.",
    options: ["goes", "go", "going", "went"],
    answer: 1,
    explanation: "Rotina com they: verbo na forma base (go).",
    topic: "Present simple",
    reviewHref: "/materiais",
  },
  {
    id: 4,
    level: "A2",
    prompt: "Complete: I ___ TV yesterday.",
    options: ["watch", "watches", "watched", "watching"],
    answer: 2,
    explanation: "“Yesterday” pede passado: watched.",
    topic: "Past simple",
    reviewHref: "/blog/past-simple-conte-sua-historia",
  },
  {
    id: 5,
    level: "B1",
    prompt: "Complete: If I ___ more time, I would travel more.",
    options: ["have", "had", "has", "having"],
    answer: 1,
    explanation: "Situação hipotética: If I had…, I would…",
    topic: "Second conditional",
    reviewHref: "/materiais",
  },
  {
    id: 6,
    level: "B1",
    prompt: "Complete: She has lived here ___ 2019.",
    options: ["for", "since", "from", "at"],
    answer: 1,
    explanation: "Ponto de partida no tempo usa since (desde 2019).",
    topic: "Present perfect — since/for",
    reviewHref: "/materiais",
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
    explanation: "Duração até hoje: have been working for five years.",
    topic: "Present perfect continuous",
    reviewHref: "/materiais",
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
    explanation: "Passado anterior a outro passado: had already started.",
    topic: "Past perfect",
    reviewHref: "/materiais",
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
    explanation: "“Straightforward” = direto, fácil de entender.",
    topic: "Vocabulário B2",
    reviewHref: "/materiais",
  },
  {
    id: 10,
    level: "B2",
    prompt: "Complete: Despite ___ tired, she finished the report.",
    options: ["be", "been", "being", "is"],
    answer: 2,
    explanation: "Depois de despite, usa-se -ing: despite being tired.",
    topic: "Despite + -ing",
    reviewHref: "/materiais",
  },
  {
    id: 11,
    level: "A2",
    passage:
      "Maria works in a small shop near her house. Every morning, she opens the shop at eight and helps the first customers. On Fridays, she closes early and visits her mother.",
    prompt: "Reading: What does Maria do on Fridays?",
    options: [
      "She opens the shop late.",
      "She closes early and visits her mother.",
      "She works all night.",
      "She travels to another city.",
    ],
    answer: 1,
    explanation: "O texto diz: “On Fridays, she closes early and visits her mother.”",
    topic: "Reading A2 — detalhe",
    reviewHref: "/blog",
  },
  {
    id: 12,
    level: "A2",
    passage:
      "Maria works in a small shop near her house. Every morning, she opens the shop at eight and helps the first customers. On Fridays, she closes early and visits her mother.",
    prompt: "Reading: The shop is…",
    options: ["far from her house", "near her house", "in a big mall", "closed in the morning"],
    answer: 1,
    explanation: "“a small shop near her house” = perto da casa dela.",
    topic: "Reading A2 — detalhe",
    reviewHref: "/blog",
  },
  {
    id: 13,
    level: "B1",
    passage:
      "When Lucas started learning English, he was afraid of making mistakes. His teacher told him that mistakes show what to study next. Now Lucas speaks in every class, and although he still makes errors, he understands much more than before.",
    prompt: "Reading: What is the main idea of the text?",
    options: [
      "Lucas stopped studying English.",
      "Mistakes can help Lucas learn.",
      "Lucas's teacher speaks too fast.",
      "English classes are very expensive.",
    ],
    answer: 1,
    explanation: "A ideia central: errar mostra o que estudar — e ele evoluiu falando.",
    topic: "Reading B1 — ideia principal",
    reviewHref: "/blog",
  },
  {
    id: 14,
    level: "B1",
    passage:
      "When Lucas started learning English, he was afraid of making mistakes. His teacher told him that mistakes show what to study next. Now Lucas speaks in every class, and although he still makes errors, he understands much more than before.",
    prompt: "Reading: How does Lucas feel now?",
    options: [
      "He is still too afraid to speak.",
      "He speaks in class and understands more.",
      "He never makes mistakes now.",
      "He wants a new teacher.",
    ],
    answer: 1,
    explanation: "“Now Lucas speaks in every class… he understands much more.”",
    topic: "Reading B1 — inferência",
    reviewHref: "/blog",
  },
];

export type LevelResult = {
  level: "A1" | "A2" | "B1" | "B2";
  title: string;
  description: string;
  nextStep: string;
};

export function levelForScore(score: number, total: number): LevelResult {
  if (score <= Math.floor(total * 0.3)) {
    return {
      level: "A1",
      title: "Iniciante (A1)",
      description:
        "Você está começando agora: entende frases simples do dia a dia e está construindo a base do inglês.",
      nextStep:
        "O próximo passo é um curso do zero, com frases úteis desde a primeira aula.",
    };
  }
  if (score <= Math.floor(total * 0.55)) {
    return {
      level: "A2",
      title: "Básico (A2)",
      description:
        "Você já se vira em situações simples — apresentações, rotina, passado e futuro — e está pronto para ampliar o vocabulário.",
      nextStep:
        "O próximo passo é consolidar a base e praticar conversas do dia a dia com frases que você realmente usa.",
    };
  }
  if (score <= Math.floor(total * 0.78)) {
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
