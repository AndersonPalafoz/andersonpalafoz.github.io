export type PilotMedalCategory = "achievement" | "academic" | "manual" | "streak" | "mastery";

/** Nível visual da medalha: bronze = começar, prata = consolidar, ouro = dominar. */
export type MedalTier = "bronze" | "prata" | "ouro";

/** Habilidade da taxonomia do site (metadata.skill validado no servidor). */
export type MedalSkill = "listening" | "speaking" | "reading" | "writing" | "grammar" | "vocabulary";

export type PilotMedalDefinition = {
  code: string;
  title: string;
  description: string;
  icon: string;
  category: PilotMedalCategory;
  requirement: string;
  tier: MedalTier;
  /** automatic = gatilho real em lib/medal-triggers.ts; manual = professor/admin com justificativa. */
  trigger: "automatic" | "manual";
  skill?: MedalSkill;
};

/**
 * Catálogo de medalhas. Taxonomia:
 * - achievement (Jornada): marcos do percurso no curso;
 * - academic (Habilidades): prática das 4 habilidades + gramática/vocabulário;
 * - streak (Constância): sequência de dias de estudo (America/Bahia);
 * - mastery (Domínio): consolidação mensurável (curso concluído, certificado, volume);
 * - manual (Reconhecimento): observação do professor, sempre com justificativa.
 *
 * Medalha automática só entra com fonte de dado real no servidor e limiar em
 * lib/medal-triggers.ts (mesma fonte do progresso exibido). Nada de barra
 * inventada: sem fonte confiável, a medalha é manual.
 */
export const PILOT_MEDALS: readonly PilotMedalDefinition[] = [
  // ── Jornada ──────────────────────────────────────────────────────────────
  {
    code: "primeiro-passo",
    title: "Primeiro Passo",
    description: "Reconhece a primeira aula concluída pelo aluno em um curso.",
    icon: "🚀",
    category: "achievement",
    requirement: "Concluir a primeira aula de um curso com progresso persistido.",
    tier: "bronze",
    trigger: "automatic",
  },
  {
    code: "trilha-iniciada",
    title: "Trilha Iniciada",
    description: "Reconhece o início consistente de uma trilha de aprendizagem.",
    icon: "🧭",
    category: "achievement",
    requirement: "Concluir pelo menos 25% das aulas de um curso que possua aulas cadastradas.",
    tier: "bronze",
    trigger: "automatic",
  },
  {
    code: "metade-do-caminho",
    title: "Metade do Caminho",
    description: "Reconhece quem já percorreu metade de um curso sem desistir.",
    icon: "⛰️",
    category: "achievement",
    requirement: "Concluir pelo menos 50% das aulas de um mesmo curso.",
    tier: "prata",
    trigger: "automatic",
  },
  {
    code: "quatro-habilidades",
    title: "Quatro Habilidades",
    description: "Celebra praticar listening, speaking, reading e writing — inglês por inteiro, como na metodologia ESA.",
    icon: "🎯",
    category: "achievement",
    requirement: "Praticar as quatro habilidades: 1 listening, 1 speaking, 1 reading e 1 writing registrados.",
    tier: "prata",
    trigger: "automatic",
  },
  // ── Habilidades ──────────────────────────────────────────────────────────
  {
    code: "voz-em-pratica",
    title: "Voz em Prática",
    description: "Reconhece o envio de uma prática válida de speaking.",
    icon: "🎙️",
    category: "academic",
    requirement: "Enviar uma atividade de speaking com gravação válida registrada.",
    tier: "bronze",
    trigger: "automatic",
    skill: "speaking",
  },
  {
    code: "voz-confiante",
    title: "Voz Confiante",
    description: "Valoriza a coragem de praticar a comunicação oral em inglês.",
    icon: "🎧",
    category: "academic",
    requirement: "Enviar práticas válidas de speaking em três atividades diferentes, com gravação registrada.",
    tier: "prata",
    trigger: "automatic",
    skill: "speaking",
  },
  {
    code: "escuta-em-pratica",
    title: "Escuta em Prática",
    description: "Reconhece a prática de compreensão oral em atividades de listening.",
    icon: "👂",
    category: "academic",
    requirement: "Concluir atividades de listening em três atividades diferentes.",
    tier: "bronze",
    trigger: "automatic",
    skill: "listening",
  },
  {
    code: "primeira-escrita",
    title: "Primeira Escrita",
    description: "Reconhece o primeiro texto entregue em uma atividade de writing.",
    icon: "📝",
    category: "academic",
    requirement: "Entregar o primeiro texto em uma atividade de writing.",
    tier: "bronze",
    trigger: "automatic",
    skill: "writing",
  },
  {
    code: "escrita-em-destaque",
    title: "Escrita em Destaque",
    description: "Reconhece uma produção escrita cuidadosa e orientada por feedback.",
    icon: "✍️",
    category: "academic",
    requirement: "Entregar textos em três atividades de writing diferentes — ou reconhecimento do professor, com justificativa registrada.",
    tier: "prata",
    trigger: "automatic",
    skill: "writing",
  },
  {
    code: "revisao-que-fortalece",
    title: "Revisão que Fortalece",
    description: "Valoriza reescrever depois do feedback: é assim que a escrita melhora de verdade.",
    icon: "🔁",
    category: "academic",
    requirement: "Entregar uma nova versão de um texto de writing (reescrita registrada).",
    tier: "prata",
    trigger: "automatic",
    skill: "writing",
  },
  {
    code: "leitor-em-pratica",
    title: "Leitor em Prática",
    description: "Reconhece a leitura em inglês com compreensão registrada nas perguntas.",
    icon: "📖",
    category: "academic",
    requirement: "Concluir atividades de reading em três atividades diferentes.",
    tier: "bronze",
    trigger: "automatic",
    skill: "reading",
  },
  {
    code: "explorador-do-vocabulario",
    title: "Explorador do Vocabulário",
    description: "Celebra a ampliação intencional do repertório lexical em inglês.",
    icon: "🗺️",
    category: "academic",
    requirement: "Concluir cinco atividades de vocabulário diferentes — ou reconhecimento do professor, com justificativa registrada.",
    tier: "prata",
    trigger: "automatic",
    skill: "vocabulary",
  },
  {
    code: "mestre-da-gramatica",
    title: "Mestre da Gramática",
    description: "Reconhece a evolução na compreensão e aplicação de estruturas gramaticais.",
    icon: "🧠",
    category: "academic",
    requirement: "Concluir cinco atividades de gramática diferentes com nota de pelo menos 70 — ou reconhecimento do professor, com justificativa registrada.",
    tier: "ouro",
    trigger: "automatic",
    skill: "grammar",
  },
  // ── Constância ───────────────────────────────────────────────────────────
  {
    code: "constancia-na-trilha",
    title: "Constância na Trilha",
    description: "Reconhece o compromisso contínuo do aluno com sua aprendizagem.",
    icon: "🔥",
    category: "streak",
    requirement: "Manter uma sequência de estudos registrada por pelo menos sete dias.",
    tier: "prata",
    trigger: "automatic",
  },
  {
    code: "constancia-de-um-mes",
    title: "Constância de um Mês",
    description: "Um mês inteiro estudando sem quebrar a sequência: hábito formado.",
    icon: "📅",
    category: "streak",
    requirement: "Manter uma sequência de estudos registrada por pelo menos trinta dias.",
    tier: "ouro",
    trigger: "automatic",
  },
  // ── Domínio ──────────────────────────────────────────────────────────────
  {
    code: "curso-concluido",
    title: "Curso Concluído",
    description: "Reconhece a conclusão de todas as aulas de um curso.",
    icon: "🏁",
    category: "mastery",
    requirement: "Concluir 100% das aulas de um curso com pelo menos quatro aulas.",
    tier: "ouro",
    trigger: "automatic",
  },
  {
    code: "conquista-certificada",
    title: "Conquista Certificada",
    description: "Reconhece a emissão do primeiro certificado do aluno na plataforma.",
    icon: "🏅",
    category: "mastery",
    requirement: "Ter um certificado emitido em seu nome na plataforma.",
    tier: "ouro",
    trigger: "automatic",
  },
  {
    code: "voz-fluente",
    title: "Voz Fluente",
    description: "Volume de prática oral que constrói fluência: dez speakings diferentes.",
    icon: "🗣️",
    category: "mastery",
    requirement: "Enviar práticas válidas de speaking em dez atividades diferentes.",
    tier: "ouro",
    trigger: "automatic",
    skill: "speaking",
  },
  {
    code: "escuta-atenta",
    title: "Escuta Atenta",
    description: "Ouvido treinado: dez atividades de listening diferentes concluídas.",
    icon: "🎵",
    category: "mastery",
    requirement: "Concluir atividades de listening em dez atividades diferentes.",
    tier: "ouro",
    trigger: "automatic",
    skill: "listening",
  },
  {
    code: "mente-afiada",
    title: "Mente Afiada",
    description: "Precisão nas verificações: quizzes concluídos com nota alta, repetidas vezes.",
    icon: "⚡",
    category: "mastery",
    requirement: "Concluir cinco quizzes diferentes com nota de pelo menos 80.",
    tier: "ouro",
    trigger: "automatic",
  },
  // ── Reconhecimento (manual) ──────────────────────────────────────────────
  {
    code: "participacao-destacada",
    title: "Participação Destacada",
    description: "Reconhece uma contribuição relevante observada pelo professor.",
    icon: "🌟",
    category: "manual",
    requirement: "Concessão manual por administrador com justificativa registrada.",
    tier: "prata",
    trigger: "manual",
  },
  {
    code: "colaborador-da-turma",
    title: "Colaborador da Turma",
    description: "Reconhece atitudes de cooperação que fortalecem a aprendizagem coletiva.",
    icon: "🤝",
    category: "manual",
    requirement: "Concessão manual por administrador ou professor com justificativa registrada.",
    tier: "prata",
    trigger: "manual",
  },
  // ── Novas conquistas (26/12/2026) ───────────────────────────────────────
  { code:"dez-aulas", title:"Dez Aulas", description:"Dez aulas concluídas: a jornada ganhou ritmo.", icon:"👣", category:"achievement", requirement:"Concluir dez aulas com progresso persistido.", tier:"bronze", trigger:"automatic" },
  { code:"vinte-e-cinco-aulas", title:"Vinte e Cinco Aulas", description:"Vinte e cinco aulas concluídas, sem atalho.", icon:"🛣️", category:"achievement", requirement:"Concluir vinte e cinco aulas com progresso persistido.", tier:"prata", trigger:"automatic" },
  { code:"quase-la", title:"Quase Lá", description:"Três quartos de um curso percorridos: a linha de chegada apareceu.", icon:"📈", category:"achievement", requirement:"Concluir pelo menos 75% das aulas de um mesmo curso.", tier:"prata", trigger:"automatic" },
  { code:"leitor-assiduo", title:"Leitor Assíduo", description:"Dez leituras em inglês concluídas com compreensão registrada.", icon:"🔖", category:"academic", requirement:"Concluir atividades de reading em dez atividades diferentes.", tier:"ouro", trigger:"automatic", skill:"reading" },
  { code:"tesouro-de-palavras", title:"Tesouro de Palavras", description:"Repertório lexical construído atividade a atividade.", icon:"📚", category:"academic", requirement:"Concluir quinze atividades de vocabulário diferentes — ou reconhecimento do professor, com justificativa registrada.", tier:"ouro", trigger:"automatic", skill:"vocabulary" },
  { code:"escritor-em-ritmo", title:"Escritor em Ritmo", description:"Dez textos entregues: escrever virou prática, não evento.", icon:"🗒️", category:"academic", requirement:"Entregar textos em dez atividades de writing diferentes.", tier:"ouro", trigger:"automatic", skill:"writing" },
  { code:"tres-dias-seguidos", title:"Três Dias Seguidos", description:"O hábito começa pequeno: três dias de estudo em sequência.", icon:"🌅", category:"streak", requirement:"Manter uma sequência de estudos registrada por pelo menos três dias.", tier:"bronze", trigger:"automatic" },
  { code:"duas-semanas-de-ritmo", title:"Duas Semanas de Ritmo", description:"Quatorze dias seguidos estudando inglês.", icon:"🗓️", category:"streak", requirement:"Manter uma sequência de estudos registrada por pelo menos quatorze dias.", tier:"prata", trigger:"automatic" },
  { code:"sessenta-dias-de-constancia", title:"Sessenta Dias de Constância", description:"Dois meses de sequência: constância de verdade.", icon:"🏆", category:"streak", requirement:"Manter uma sequência de estudos registrada por pelo menos sessenta dias.", tier:"ouro", trigger:"automatic" },
  { code:"precisao-maxima", title:"Precisão Máxima", description:"Dez quizzes com nota alta: precisão repetida, não sorte.", icon:"💎", category:"mastery", requirement:"Concluir dez quizzes diferentes com nota de pelo menos 80.", tier:"ouro", trigger:"automatic" },
  { code:"coragem-para-falar", title:"Coragem para Falar", description:"Reconhece quem se arrisca a falar inglês mesmo com medo de errar.", icon:"💬", category:"manual", requirement:"Concessão manual por administrador ou professor com justificativa registrada.", tier:"bronze", trigger:"manual" },
  { code:"ideia-brilhante", title:"Ideia Brilhante", description:"Reconhece uma ideia criativa que enriqueceu a aula.", icon:"💡", category:"manual", requirement:"Concessão manual por administrador ou professor com justificativa registrada.", tier:"prata", trigger:"manual" },
  { code:"presenca-exemplar", title:"Presença Exemplar", description:"Reconhece pontualidade e presença que inspiram a turma.", icon:"✅", category:"manual", requirement:"Concessão manual por administrador ou professor com justificativa registrada.", tier:"prata", trigger:"manual" },
  { code:"superacao", title:"Superação", description:"Reconhece quem venceu uma dificuldade real e continuou.", icon:"🌱", category:"manual", requirement:"Concessão manual por administrador ou professor com justificativa registrada.", tier:"ouro", trigger:"manual" },
] as const;

export function getPilotMedal(code: string) {
  return PILOT_MEDALS.find((medal) => medal.code === code) ?? null;
}

export function isPilotMedalCode(code: string): boolean {
  return Boolean(getPilotMedal(code));
}

export const PILOT_MEDAL_CODES = PILOT_MEDALS.map((medal) => medal.code);

export const MEDAL_CATEGORY_LABELS: Record<string, string> = {
  achievement: "Conquistas",
  academic: "Habilidades",
  streak: "Constância",
  mastery: "Domínio",
  manual: "Reconhecimento",
};

export function medalCategoryLabel(category: string): string {
  return MEDAL_CATEGORY_LABELS[category] ?? category;
}

export const MEDAL_TIER_LABELS: Record<MedalTier, string> = {
  bronze: "Bronze",
  prata: "Prata",
  ouro: "Ouro",
};

export function medalTierLabel(tier: string | null | undefined): string | null {
  return tier && tier in MEDAL_TIER_LABELS ? MEDAL_TIER_LABELS[tier as MedalTier] : null;
}
