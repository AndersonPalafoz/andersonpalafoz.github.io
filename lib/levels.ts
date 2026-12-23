export function formatLevel(level: string | null | undefined): string {
  if (!level) return "Básico [A1-A2]";
  const upper = level.trim().toUpperCase();
  if (upper.includes("A1") || upper.includes("A2") || upper.includes("BÁSICO") || upper.includes("BASICO")) {
    return "Básico [A1-A2]";
  }
  if (upper.includes("B1") || upper.includes("B2") || upper.includes("INTERMEDIÁRIO") || upper.includes("INTERMEDIARIO")) {
    return "Intermediário [B1-B2]";
  }
  if (upper.includes("C1") || upper.includes("C2") || upper.includes("AVANÇADO") || upper.includes("AVANCADO")) {
    return "Avançado [C1-C2]";
  }
  return `Geral [${level}]`;
}

/**
 * Níveis trabalhados nas aulas próprias (A1–B2).
 *
 * Descrições práticas do que a pessoa passa a conseguir fazer em cada
 * etapa. Não são promessa de prazo nem certificação oficial de
 * proficiência: o avanço depende do nível inicial, da frequência das
 * aulas e do estudo entre elas.
 */
export type EnglishLevel = {
  code: "A1" | "A2" | "B1" | "B2";
  title: string;
  summary: string;
  canDo: string[];
  focus: string[];
  nextStep: string;
};

export const ENGLISH_LEVELS: EnglishLevel[] = [
  {
    code: "A1",
    title: "Primeiros passos",
    summary: "Para quem está começando do zero ou retomando depois de muito tempo.",
    canDo: [
      "Apresentar-se e falar de você, da família e da rotina",
      "Fazer pedidos e perguntas simples do dia a dia",
      "Entender frases curtas e familiares, faladas devagar",
      "Ler avisos, mensagens curtas e textos simples",
    ],
    focus: [
      "Vocabulário do dia a dia dentro de frases completas",
      "Presente simples e verbos mais usados, em contexto",
      "Pronúncia e escuta desde as primeiras aulas",
    ],
    nextStep: "Com a base firme, o A2 amplia o repertório para passado, planos e situações com mais autonomia.",
  },
  {
    code: "A2",
    title: "Autonomia básica",
    summary: "Para quem já se vira no básico e quer lidar melhor com situações reais.",
    canDo: [
      "Contar o que aconteceu e falar de planos",
      "Resolver situações de viagem, compras e serviços",
      "Descrever trabalho, estudos e experiências simples",
      "Entender a ideia principal de mensagens e conversas do cotidiano",
    ],
    focus: [
      "Passado, futuro e comparações dentro de histórias reais",
      "Perguntas e respostas com mais segurança",
      "Leitura e escuta de textos curtos do dia a dia",
    ],
    nextStep: "No B1, a conversa ganha continuidade: opiniões, histórias e explicações sem depender de frases prontas.",
  },
  {
    code: "B1",
    title: "Conversação com continuidade",
    summary: "Para quem quer conversar, viajar e trabalhar em inglês com mais independência.",
    canDo: [
      "Manter conversas sobre temas familiares e de interesse pessoal",
      "Contar histórias, explicar planos e dar opiniões com motivos",
      "Lidar com imprevistos em viagem e no trabalho",
      "Entender os pontos principais de textos e falas claras",
    ],
    focus: [
      "Fluidez para falar sem traduzir palavra por palavra",
      "Estruturas para narrar, comparar, sugerir e justificar",
      "Vocabulário por objetivo: trabalho, viagem ou estudos",
    ],
    nextStep: "O B2 aprofunda precisão e argumentação para reuniões, entrevistas e comunicação profissional.",
  },
  {
    code: "B2",
    title: "Confiança e argumentação",
    summary: "Para quem já conversa e quer precisão para trabalho, entrevistas e temas mais complexos.",
    canDo: [
      "Argumentar, negociar e defender um ponto de vista",
      "Participar de reuniões e entrevistas com mais segurança",
      "Entender ideias principais e detalhes de textos mais longos",
      "Escrever mensagens e textos claros sobre temas variados",
    ],
    focus: [
      "Precisão gramatical e escolha de vocabulário conforme a situação",
      "Escuta de falas mais rápidas e com sotaques diferentes",
      "Apresentação, entrevista e escrita profissional no seu objetivo",
    ],
    nextStep: "Depois do B2, a biblioteca de materiais pode avançar para C1 e C2 conforme o objetivo de estudo.",
  },
];
