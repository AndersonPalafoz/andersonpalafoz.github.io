// Teste de nível adaptativo (autoavaliação) — banco de 40 perguntas originais
// A1–C1 em gramática, vocabulário, leitura e escuta. O teste faz 16 perguntas:
// começa no A2 e sobe ou desce conforme as respostas (escada adaptativa), para
// não cansar quem está começando nem subestimar quem já é avançado.
// Resultado indicativo: não substitui exame oficial nem avaliação em aula.

export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1";
export type LevelSkill = "grammar" | "vocabulary" | "reading" | "listening";

export const CEFR_LEVELS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1"];
export const LEVEL_SKILLS: LevelSkill[] = ["grammar", "vocabulary", "reading", "listening"];
export const SKILL_LABELS: Record<LevelSkill, string> = {
  grammar: "Gramática",
  vocabulary: "Vocabulário",
  reading: "Leitura",
  listening: "Escuta",
};
export const LEVEL_TEST_TOTAL = 16;

export type LevelTestQuestion = {
  id: number;
  level: CefrLevel;
  skill: LevelSkill;
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
  topic: string;
  reviewHref: string;
  /** Mini-texto (leitura). */
  passage?: string;
  /** Texto falado pelo aparelho (escuta) — só aparece na revisão final. */
  audioText?: string;
};

let nextId = 0;
function q(
  level: CefrLevel,
  skill: LevelSkill,
  prompt: string,
  options: string[],
  answer: number,
  explanation: string,
  topic: string,
  extra?: { passage?: string; audioText?: string; reviewHref?: string },
): LevelTestQuestion {
  nextId += 1;
  return {
    id: nextId,
    level,
    skill,
    prompt,
    options,
    answer,
    explanation,
    topic,
    reviewHref: extra?.reviewHref ?? "/materiais",
    passage: extra?.passage,
    audioText: extra?.audioText,
  };
}

const QUESTION_BANK: LevelTestQuestion[] = [
  // ---------- A1 ----------
  q("A1", "grammar", "Complete: She ___ a teacher.", ["are", "is", "am", "be"], 1,
    "Com she, o verb to be é is.", "Verb to be"),
  q("A1", "grammar", "Complete: I ___ from Salvador.", ["is", "are", "am", "be"], 2,
    "Com I, o verb to be é am.", "Verb to be"),
  q("A1", "vocabulary", "You drink water from a ___.", ["plate", "chair", "shoe", "glass"], 3,
    "Água se bebe num glass (copo).", "Vocabulário do dia a dia"),
  q("A1", "vocabulary", "Choose the correct word: My mother's sister is my ___.", ["aunt", "uncle", "cousin", "grandmother"], 0,
    "A irmã da mãe é aunt (tia).", "Família"),
  q("A1", "reading", "Reading: Where is Ana?", ["At school", "At home", "At work", "In a shop"], 1,
    "O texto diz: “Ana is at home today.”", "Reading A1 — detalhe",
    { passage: "Ana is at home today. She is with her brother, Pedro. They are in the kitchen." }),
  q("A1", "reading", "Reading: What time does the class start?", ["At seven", "At eight", "At nine", "At ten"], 2,
    "“The class starts at nine.”", "Reading A1 — detalhe",
    { passage: "The English class is on Mondays. The class starts at nine and finishes at ten." }),
  q("A1", "listening", "Listening: What does the woman want?", ["Coffee", "Tea", "Water", "Juice"], 2,
    "Ela pede: “Can I have some water, please?”", "Listening A1 — pedido",
    { audioText: "Excuse me. Can I have some water, please?" }),
  q("A1", "listening", "Listening: Where is the man?", ["At the station", "At school", "At home", "At the beach"], 0,
    "Ele diz: “I am at the station.”", "Listening A1 — lugar",
    { audioText: "Hello, Maria. I am at the station. The train is late." }),

  // ---------- A2 ----------
  q("A2", "grammar", "Complete: They ___ to school every day.", ["goes", "going", "go", "went"], 2,
    "Rotina com they: verbo na forma base (go).", "Present simple"),
  q("A2", "grammar", "Complete: I ___ TV yesterday.", ["watch", "watched", "watches", "watching"], 1,
    "“Yesterday” pede passado: watched.", "Past simple",
    { reviewHref: "/blog/past-simple-conte-sua-historia" }),
  q("A2", "vocabulary", "Choose the correct word: The opposite of “cheap” is ___.", ["expensive", "easy", "full", "near"], 0,
    "Cheap (barato) × expensive (caro).", "Vocabulário A2"),
  q("A2", "vocabulary", "Complete: We need to buy bread at the ___.", ["library", "bakery", "hospital", "museum"], 1,
    "Pão se compra na bakery (padaria).", "Vocabulário da cidade"),
  q("A2", "reading", "Reading: What does Maria do on Fridays?", ["She opens the shop late.", "She works all night.", "She closes early and visits her mother.", "She travels to another city."], 2,
    "“On Fridays, she closes early and visits her mother.”", "Reading A2 — detalhe",
    { passage: "Maria works in a small shop near her house. Every morning, she opens the shop at eight and helps the first customers. On Fridays, she closes early and visits her mother.", reviewHref: "/blog" }),
  q("A2", "reading", "Reading: Why did Tom take a taxi?", ["The bus was late.", "He likes taxis.", "His car was new.", "It was sunny."], 0,
    "“The bus was late, so he took a taxi.”", "Reading A2 — causa",
    { passage: "Tom waited at the bus stop for twenty minutes. The bus was late, so he took a taxi to work.", reviewHref: "/blog" }),
  q("A2", "listening", "Listening: When is the meeting?", ["On Monday morning", "On Tuesday afternoon", "On Friday night", "Tomorrow morning"], 1,
    "“The meeting is on Tuesday afternoon.”", "Listening A2 — horário",
    { audioText: "Hi, team. The meeting is on Tuesday afternoon, at three o'clock. Please bring your notebooks." }),
  q("A2", "listening", "Listening: How much is the ticket?", ["Fifteen dollars", "Fifty dollars", "Five dollars", "Thirty dollars"], 0,
    "“It is fifteen dollars.” — cuidado: fifteen ≠ fifty.", "Listening A2 — números",
    { audioText: "One ticket to the city centre, please. — That is fifteen dollars." }),

  // ---------- B1 ----------
  q("B1", "grammar", "Complete: If I ___ more time, I would travel more.", ["have", "has", "had", "having"], 2,
    "Situação hipotética: If I had…, I would…", "Second conditional"),
  q("B1", "grammar", "Complete: She has lived here ___ 2019.", ["for", "since", "from", "at"], 1,
    "Ponto de partida no tempo usa since (desde 2019).", "Present perfect — since/for"),
  q("B1", "vocabulary", "Choose the correct word: Please ___ a decision before Friday.", ["do", "make", "take a photo", "say"], 1,
    "A colocação certa é make a decision.", "Colocações B1"),
  q("B1", "vocabulary", "“I'm looking forward to the trip” means…", ["I'm worried about the trip.", "I'm excited about the trip.", "I'm looking for the trip.", "I forgot the trip."], 1,
    "Look forward to = estar ansioso/animado esperando algo bom.", "Phrasal verbs B1"),
  q("B1", "reading", "Reading: What is the main idea of the text?", ["Lucas stopped studying English.", "English classes are very expensive.", "Mistakes can help Lucas learn.", "Lucas's teacher speaks too fast."], 2,
    "A ideia central: errar mostra o que estudar — e ele evoluiu falando.", "Reading B1 — ideia principal",
    { passage: "When Lucas started learning English, he was afraid of making mistakes. His teacher told him that mistakes show what to study next. Now Lucas speaks in every class, and although he still makes errors, he understands much more than before.", reviewHref: "/blog" }),
  q("B1", "reading", "Reading: Why did the library change its hours?", ["Students asked for more time in the evening.", "The building is new.", "Fewer people read books now.", "The staff wanted a holiday."], 0,
    "“Many students asked for more time in the evening.”", "Reading B1 — inferência",
    { passage: "The city library now closes at ten in the evening instead of eight. The change came after many students asked for more time to study after work.", reviewHref: "/blog" }),
  q("B1", "listening", "Listening: Why can't the woman come to dinner?", ["She is travelling.", "She has to work late.", "She is ill.", "She forgot the address."], 1,
    "“I have to finish a report tonight.”", "Listening B1 — motivo",
    { audioText: "I'm really sorry, but I can't come to dinner tonight. I have to finish a report for tomorrow morning." }),
  q("B1", "listening", "Listening: What will the weather be like tomorrow?", ["Rain all day", "Sunny in the morning, rain later", "Snow in the afternoon", "Very hot and dry"], 1,
    "“Sunny in the morning, but rain is expected in the afternoon.”", "Listening B1 — previsão",
    { audioText: "Tomorrow will start sunny, but rain is expected in the afternoon, so take an umbrella if you go out later." }),

  // ---------- B2 ----------
  q("B2", "grammar", "Complete: By the time we arrived, the meeting ___.", ["already started", "has already started", "is already starting", "had already started"], 3,
    "Passado anterior a outro passado: had already started.", "Past perfect"),
  q("B2", "grammar", "Complete: Despite ___ tired, she finished the report.", ["be", "being", "been", "is"], 1,
    "Depois de despite, usa-se -ing: despite being tired.", "Despite + -ing"),
  q("B2", "vocabulary", "A “straightforward” explanation is one that is…", ["very long and detailed", "full of technical words", "easy to understand", "difficult to believe"], 2,
    "“Straightforward” = direto, fácil de entender.", "Vocabulário B2"),
  q("B2", "vocabulary", "Choose the correct word: The company decided to ___ the launch until June.", ["postpone", "prevent", "pretend", "promise"], 0,
    "Postpone = adiar. Prevent = impedir; pretend = fingir.", "Vocabulário B2"),
  q("B2", "reading", "Reading: What does the writer suggest?", ["Working from home is always better.", "Offices should close on Fridays.", "Companies should let teams choose some remote days.", "Meetings are a waste of time."], 2,
    "“The best results came when teams could choose…”", "Reading B2 — opinião",
    { passage: "Working from home is neither a miracle nor a disaster. Studies suggest the best results came when teams could choose two or three remote days a week, rather than having a rule imposed on everyone.", reviewHref: "/blog" }),
  q("B2", "reading", "Reading: The word “reluctant” in the text is closest in meaning to…", ["eager", "unwilling", "confident", "careful"], 1,
    "Reluctant = relutante, sem vontade de fazer.", "Reading B2 — vocabulário em contexto",
    { passage: "Although the new system was faster, many employees were reluctant to use it, preferring the tools they already knew.", reviewHref: "/blog" }),
  q("B2", "listening", "Listening: What is the speaker's main point?", ["Technology replaces teachers.", "Practice matters more than talent.", "Grammar is not important.", "Children learn faster than adults."], 1,
    "“What separates fluent speakers is consistent practice.”", "Listening B2 — ideia principal",
    { audioText: "People often ask about talent, but what really separates fluent speakers is consistent practice over time, not a special gift." }),
  q("B2", "listening", "Listening: Why was the flight delayed?", ["Bad weather at the destination", "A technical problem with the plane", "The crew arrived late", "Too many passengers"], 1,
    "“Engineers are checking a technical problem.”", "Listening B2 — detalhe",
    { audioText: "We apologise for the delay. Engineers are checking a technical problem with the aircraft, and we expect to depart within the hour." }),

  // ---------- C1 ----------
  q("C1", "grammar", "Complete: ___ the report earlier, we could have avoided the mistake.", ["Had we read", "If we read", "We had read", "Reading"], 0,
    "Inversão formal do terceiro condicional: Had we read…", "Inversão condicional C1"),
  q("C1", "grammar", "Choose the correct sentence.", ["The data suggests a clear trend.", "The data suggest a clear trend.", "The data is suggesting clear trend.", "The data have suggested clear trend."], 1,
    "Em registro formal, data é plural: the data suggest.", "Concordância formal C1"),
  q("C1", "vocabulary", "“The proposal was met with scepticism” means people…", ["accepted it immediately", "doubted it", "ignored it completely", "celebrated it"], 1,
    "Scepticism = ceticismo, dúvida.", "Vocabulário C1"),
  q("C1", "vocabulary", "Choose the correct word: His argument, though elegant, rests on a ___ assumption.", ["flawed", "flawless", "fluent", "frequent"], 0,
    "Flawed = com falha; flawless = perfeito (não combina com though).", "Vocabulário C1"),
  q("C1", "reading", "Reading: The author's tone is best described as…", ["enthusiastic", "cautiously critical", "indifferent", "humorous"], 1,
    "“Welcome in principle, yet… quietly rewards…” = crítica cautelosa.", "Reading C1 — tom",
    { passage: "The reform is welcome in principle, yet its funding model quietly rewards the institutions that need help least, a flaw its authors have been slow to acknowledge.", reviewHref: "/blog" }),
  q("C1", "reading", "Reading: What can be inferred about the study?", ["It proves the treatment works.", "Its sample may not represent everyone.", "It was conducted over ten years.", "It contradicts all previous research."], 1,
    "“Drawn almost entirely from university students” limita a generalização.", "Reading C1 — inferência",
    { passage: "The findings are striking, though the sample was drawn almost entirely from university students, which limits how far the conclusions can be stretched.", reviewHref: "/blog" }),
  q("C1", "listening", "Listening: What does the speaker imply?", ["The plan is too expensive to consider.", "The plan's benefits are uncertain.", "The plan will definitely succeed.", "The plan has already been approved."], 1,
    "“Whether it pays off remains to be seen” = benefício incerto.", "Listening C1 — implicação",
    { audioText: "The investment is substantial, and whether it pays off in the long run remains to be seen." }),
  q("C1", "listening", "Listening: The speaker's attitude towards the new policy is…", ["fully supportive", "openly hostile", "measured and questioning", "completely indifferent"], 2,
    "“A step in the right direction, but…” = apoio medido, com perguntas.", "Listening C1 — atitude",
    { audioText: "It is a step in the right direction, but several questions about how it will work in practice remain unanswered." }),
];

// Gira as alternativas por pergunta para a resposta certa não cair sempre na
// mesma posição (A/B/C/D equilibradas no banco inteiro).
export const LEVEL_TEST_QUESTIONS: LevelTestQuestion[] = QUESTION_BANK.map((question) => {
  const shift = question.id % question.options.length;
  const options = question.options.map(
    (_, i) => question.options[(i + shift) % question.options.length],
  );
  return { ...question, options, answer: (question.answer - shift + question.options.length) % question.options.length };
});

// ---------- Escada adaptativa ----------

export type LevelAnswer = { questionId: number; chosen: number; correct: boolean };

/** Habilidade estimada 0 (A1) a 4 (C1); começa no A2. */
export const LEVEL_TEST_START_ABILITY = 1;

export function nextAbility(ability: number, question: LevelTestQuestion, correct: boolean): number {
  const levelIndex = CEFR_LEVELS.indexOf(question.level);
  // Acertar acima do nível estimado sobe mais; errar abaixo desce mais.
  const gap = levelIndex - ability;
  const step = correct ? 0.42 + Math.max(0, gap) * 0.12 : -(0.42 + Math.max(0, -gap) * 0.12);
  return Math.min(4.35, Math.max(-0.35, ability + step));
}

/**
 * Próxima pergunta: habilidade gira em rodízio (gramática → vocabulário →
 * leitura → escuta) e o nível mira a habilidade estimada, buscando a
 * pergunta não vista mais próxima desse nível.
 */
export function pickNextQuestion(
  answers: LevelAnswer[],
  ability: number,
  excludeSkills: LevelSkill[] = [],
): LevelTestQuestion | null {
  const seen = new Set(answers.map((a) => a.questionId));
  const skills = LEVEL_SKILLS.filter((s) => !excludeSkills.includes(s));
  const skill = skills[answers.length % skills.length] ?? "grammar";
  const target = Math.round(Math.min(4, Math.max(0, ability)));
  const candidates = LEVEL_TEST_QUESTIONS.filter(
    (question) => !seen.has(question.id) && question.skill === skill,
  ).sort(
    (a, b) =>
      Math.abs(CEFR_LEVELS.indexOf(a.level) - target) -
      Math.abs(CEFR_LEVELS.indexOf(b.level) - target),
  );
  return candidates[0] ?? LEVEL_TEST_QUESTIONS.find((question) => !seen.has(question.id)) ?? null;
}

export type SkillScore = { skill: LevelSkill; correct: number; total: number };

export type LevelResult = {
  level: CefrLevel;
  title: string;
  description: string;
  nextStep: string;
  courseRecommendation: string;
  score: number;
  total: number;
  skills: SkillScore[];
  strength: LevelSkill | null;
  focus: LevelSkill | null;
};

const RESULT_TEXT: Record<CefrLevel, { title: string; description: string; nextStep: string; courseRecommendation: string }> = {
  A1: {
    title: "Iniciante (A1)",
    description: "Você está começando agora: entende frases simples do dia a dia e está construindo a base do inglês.",
    nextStep: "O próximo passo é um curso do zero, com frases úteis desde a primeira aula.",
    courseRecommendation: "Curso A1 do zero — individual online ou turma online, com material digital incluído.",
  },
  A2: {
    title: "Básico (A2)",
    description: "Você já se vira em situações simples — apresentações, rotina, passado e futuro — e está pronto para ampliar o vocabulário.",
    nextStep: "O próximo passo é consolidar a base e praticar conversas do dia a dia.",
    courseRecommendation: "Curso A2 de consolidação (gramática prática + conversa), individual ou em turma online.",
  },
  B1: {
    title: "Intermediário (B1)",
    description: "Você já conversa sobre assuntos conhecidos, conta histórias e entende a ideia principal de textos e áudios.",
    nextStep: "O próximo passo é praticar conversa com mais autonomia, inclusive sobre trabalho e viagens.",
    courseRecommendation: "Curso B1 de conversação e autonomia — individual para objetivo específico ou turma online.",
  },
  B2: {
    title: "Intermediário-avançado (B2)",
    description: "Você já entende textos mais longos, argumenta e se comunica com naturalidade na maior parte das situações.",
    nextStep: "O próximo passo é refinar vocabulário e precisão para trabalho e provas, um tema de cada vez.",
    courseRecommendation: "Curso B2 de refinamento para trabalho, entrevistas ou provas, preferencialmente individual.",
  },
  C1: {
    title: "Avançado (C1)",
    description: "Você entende textos e áudios complexos, percebe nuance e se expressa com precisão em contextos exigentes.",
    nextStep: "O próximo passo é manutenção ativa e precisão fina: registro, colocações e argumentação.",
    courseRecommendation: "Aulas individuais avançadas de manutenção e precisão, no seu ritmo e objetivo.",
  },
};

export function resultFromAnswers(answers: LevelAnswer[], ability: number): LevelResult {
  const levelIndex = Math.min(4, Math.max(0, Math.round(ability)));
  const level = CEFR_LEVELS[levelIndex];
  const skills = LEVEL_SKILLS.map((skill) => {
    const ofSkill = answers.filter(
      (a) => LEVEL_TEST_QUESTIONS.find((question) => question.id === a.questionId)?.skill === skill,
    );
    return {
      skill,
      correct: ofSkill.filter((a) => a.correct).length,
      total: ofSkill.length,
    };
  }).filter((s) => s.total > 0);
  const ranked = [...skills].sort((a, b) => b.correct / b.total - a.correct / a.total);
  return {
    level,
    ...RESULT_TEXT[level],
    score: answers.filter((a) => a.correct).length,
    total: answers.length,
    skills,
    strength: ranked[0] && ranked[0].correct > 0 ? ranked[0].skill : null,
    focus: ranked.length > 1 ? ranked[ranked.length - 1].skill : null,
  };
}

/** Compatibilidade: resultado por pontuação crua (testes antigos). */
export function levelForScore(score: number, total: number): LevelResult {
  const ratio = total === 0 ? 0 : score / total;
  const ability = ratio <= 0.3 ? 0 : ratio <= 0.55 ? 1 : ratio <= 0.78 ? 2 : 3;
  return resultFromAnswers([], ability);
}

export function levelTestWhatsAppMessage(result: LevelResult, score: number, total: number): string {
  const skillLine = result.skills
    .map((s) => `${SKILL_LABELS[s.skill]} ${s.correct}/${s.total}`)
    .join(" · ");
  return `Olá, Anderson!\n\nFiz o teste de nível adaptativo no seu site: resultado ${result.title} (${score} de ${total} acertos${skillLine ? ` — ${skillLine}` : ""}).\n\nQuero agendar a aula experimental gratuita online de cerca de 30 minutos para confirmar meu nível em conversa. Sei que terças e sábados não entram: pode me dizer os próximos horários disponíveis nos outros dias?`;
}
