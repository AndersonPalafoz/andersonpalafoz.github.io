/**
 * Curso completo de Inglês A1 — 1 ano, semipresencial, 2h/semana.
 * MOLDE NÃO APROVADO (24/12/2026): estrutura completa desenhada para
 * Anderson aprovar/ajustar antes de virar curso vendável. Sem preço
 * (decisão dele), sem gabarito no material do aluno, mídia só com ficha
 * de licença (nunca NC; ND só sem adaptar; BY-SA só com aprovação dele).
 *
 * Desenho: 40 semanas letivas em 12 meses (margem para recessos,
 * feriados e avaliações), 10 unidades × 4 semanas. Cada semana tem
 * 2h no total: 1h online guiada (antes: preparação + escuta/leitura)
 * e 1h presencial (durante: ESA completo com fala em sala), mais
 * fixação curta depois. Quatro habilidades em toda unidade.
 */

import { deriveDisplayModality } from "./course-purposes";
import type { MaterialAudience, MaterialKind, SessionPhase } from "./course-layers";

export const A1_COURSE = {
  slug: "ingles-a1-semipresencial-1-ano",
  title: "Inglês A1 — Semipresencial (1 ano)",
  status: "MOLDE_NAO_APROVADO",
  purpose: "tradicional",
  level: "A1",
  /** Eixo de entrega existente: tipo 2 + encontro presencial = semipresencial. */
  courseType: 2,
  syncModality: "presencial",
  durationMonths: 12,
  teachingWeeks: 40,
  hoursPerWeek: 2,
  onlineMinutesPerWeek: 60,
  inPersonMinutesPerWeek: 60,
  /** Preço é decisão de Anderson; molde não inventa valor. */
  priceBrl: null,
} as const;

export function a1DisplayModality() {
  return deriveDisplayModality({
    courseType: A1_COURSE.courseType,
    syncModality: A1_COURSE.syncModality,
  });
}

/**
 * Decisões D0–D6 do A1 (24/12/2026): painel interno só do professor.
 * "Recomendada" é proposta pronta para Anderson responder
 * "recomendadas em tudo" ou ajustar item a item — nada aqui está
 * aprovado, e o "Faça" dele não aprova preço, modalidade nem
 * conteúdo. Sem preço novo, sem vitrine, sem aluno, sem gabarito.
 */
export interface A1Decision {
  id: "D0" | "D1" | "D2" | "D3" | "D4" | "D5" | "D6";
  title: string;
  status: "PENDENTE_DECISAO_ANDERSON";
  recommended: string;
  alternatives: string;
  impact: string;
}

export const A1_DECISIONS: A1Decision[] = [
  {
    id: "D0",
    title: "Núcleo único do curso",
    status: "PENDENTE_DECISAO_ANDERSON",
    recommended:
      "12 unidades × 8 sessões = 96h nas modalidades; modalidade muda só a entrega. Este molde (10u/80h) seria refeito para 12/96 antes de importar no banco.",
    alternatives: "10u/80h (reescreve banco/provas/materiais) ou núcleos diferentes por modalidade (não recomendado).",
    impact: "Define carga do certificado (96h), banco de 252 itens, 17 provas e materiais num núcleo só.",
  },
  {
    id: "D1",
    title: "EAD pleno × assistido",
    status: "PENDENTE_DECISAO_ANDERSON",
    recommended:
      "Assistido na primeira turma, dentro das 2h/semana: 1 sessão assíncrona + 1 encontro online ao vivo. EAD pleno não lança agora.",
    alternatives: "Pleno (2 assíncronas) ou pleno + clínica quinzenal/mensal com carga extra declarada.",
    impact: "Define calendário/chamada do encontro, teto de turma e fila de correção de speaking/writing.",
  },
  {
    id: "D2",
    title: "Preço e enquadramento por modalidade",
    status: "PENDENTE_DECISAO_ANDERSON",
    recommended:
      "Só valores já seus/publicados: turma assistida na turma online vigente e trilha particular nos valores vigentes por hora/pacote. Pleno e turma presencial/semipresencial não lançam; “turmas só online” fica mantida.",
    alternatives: "Preço próprio para o pleno ou turma presencial/semipresencial com local/tamanho/valor novos — decisão sua, nada presumido.",
    impact: "Só depois do seu ok e dos portões de conteúdo/mídia existiria vitrine/produto no Stripe. Até lá, preço null.",
  },
  {
    id: "D3",
    title: "Voz dos áudios",
    status: "PENDENTE_DECISAO_ANDERSON",
    recommended:
      "Sua voz nos textos-modelo e palavras-alvo (1 gravação por unidade); sintética só em drill repetitivo identificado. A voz sintética da U1 é só molde de estudo.",
    alternatives: "Sintética em tudo ou outra voz humana licenciada.",
    impact: "Mídia só own-work/domínio público/CC BY com ficha; nunca NC; ND só sem adaptar; BY-SA só com seu ok.",
  },
  {
    id: "D4",
    title: "Evidência mínima do certificado",
    status: "PENDENTE_DECISAO_ANDERSON",
    recommended:
      "Pacote de evidências: pelo menos 9/12 unidades com speaking + writing corrigidos, prova final realizada e participação ≥ 75% dos encontros ao vivo. Nota vazia nunca vira 0.",
    alternatives: "Só conclusão da trilha (certifica clique) ou só prova final.",
    impact: "Certificado verificável de 96h (D0); sua assinatura continua pendente de você mandar.",
  },
  {
    id: "D5",
    title: "Rubrica de writing (e speaking)",
    status: "PENDENTE_DECISAO_ANDERSON",
    recommended:
      "Rubricas separadas, 4 critérios × 0–5, feedback + 1 reescrita/regravação. Writing: tarefa, vocabulário, gramática-alvo, organização/ortografia. Speaking troca ortografia por pronúncia inteligível.",
    alternatives: "Rubrica única atual ou escala menor 0–2 por critério.",
    impact: "Rubrica é material do professor; aluno vê nota/feedback, nunca gabarito.",
  },
  {
    id: "D6",
    title: "Aprovação unidade a unidade",
    status: "PENDENTE_DECISAO_ANDERSON",
    recommended:
      "U1 como piloto completo para seu ok, depois lotes U2–U4, U5–U8 e U9–U12 com o mesmo critério de aceite.",
    alternatives: "Aprovar em outra ordem/lotes — ok continua expresso por lote.",
    impact: "Aprovar conteúdo não libera aluno nem abre turma; abertura é decisão expressa separada.",
  },
];

export type A1Skill = "listening" | "speaking" | "reading" | "writing" | "grammar" | "vocabulary";
export type A1EsaStage = "engage" | "study" | "activate";

export interface A1UnitSpec {
  title: string;
  canDo: string[];
  vocabulary: string[];
  grammar: string;
  pronunciation: string;
  /** Foco comunicativo de cada uma das 4 semanas. */
  weekFocus: [string, string, string, string];
  /** Cena/tarefa final da unidade (Activate de fechamento). */
  finalTask: string;
  /** Brief de mídia útil: porquê + tarefa + alt (arquivo só com licença). */
  mediaBrief: { why: string; task: string; alt: string };
}

export const A1_UNITS: A1UnitSpec[] = [
  {
    title: "Hello! Apresentações e sala de aula",
    canDo: ["Cumprimentar e me apresentar", "Dizer nome, origem e ocupação", "Pedir ajuda em sala"],
    vocabulary: ["hello/goodbye", "name", "from", "teacher/student", "please/thank you", "numbers 0–20"],
    grammar: "Verb be (I am / you are), perguntas What is your name? / Where are you from?",
    pronunciation: "Sons iniciais, alfabeto e soletrar o nome",
    weekFocus: ["Cumprimentos e nome", "Origem e ocupação", "Números e telefone", "Linguagem de sala + miniapresentação"],
    finalTask: "Apresentar-se a um colega novo e apresentar o colega à turma",
    mediaBrief: { why: "Prever linguagem do encontro antes de ouvir", task: "Hello ou Goodbye? Ouvir e completar Nice to ___ you", alt: "Duas pessoas se cumprimentando; balão diz Hello" },
  },
  {
    title: "Minha família e pessoas",
    canDo: ["Falar da família", "Descrever pessoas de forma simples", "Perguntar idade e relação"],
    vocabulary: ["family members", "age", "tall/short", "hair/eyes", "friend", "numbers 21–100"],
    grammar: "Possessives (my/your/his/her), be + adjetivo, How old is…?",
    pronunciation: "th em mother/father/brother; plural -s",
    weekFocus: ["Membros da família", "Idades e números grandes", "Aparência simples", "Foto da família: apresentar e responder"],
    finalTask: "Apresentar uma foto (real ou desenhada) da família em 6 frases",
    mediaBrief: { why: "Ligar pessoa–relação–idade na imagem sustenta a descrição", task: "Ouvir e apontar quem é quem na árvore da família", alt: "Árvore de família com retratos e nomes" },
  },
  {
    title: "Rotina e horários",
    canDo: ["Dizer as horas", "Descrever meu dia", "Perguntar sobre rotina"],
    vocabulary: ["wake up/get up", "breakfast/lunch/dinner", "work/study", "always/usually/sometimes/never", "days of the week"],
    grammar: "Present simple (I/you/we/they), at + hora, on + dia",
    pronunciation: "Palavras de rotina com sílaba forte marcada",
    weekFocus: ["Horas e relógio", "Manhã e tarde", "Noite e fim de semana", "Comparar rotinas em dupla"],
    finalTask: "Entrevistar o colega e relatar 4 diferenças de rotina",
    mediaBrief: { why: "Relógio visual ancora at + hora sem tradução", task: "Look at the clock. What time is breakfast?", alt: "Relógio analógico marcando sete horas ao lado de café da manhã" },
  },
  {
    title: "Casa, bairro e lugares",
    canDo: ["Descrever minha casa", "Dizer onde ficam lugares", "Perguntar e dar direções simples"],
    vocabulary: ["rooms", "furniture", "near/next to/opposite", "bank/market/school", "left/right/straight"],
    grammar: "There is / there are, preposições de lugar, imperativos de direção",
    pronunciation: "There is × there are em fala ligada",
    weekFocus: ["Cômodos e móveis", "Minha rua e bairro", "Lugares da cidade", "Mapa: dar e seguir direções"],
    finalTask: "Guiar o colega no mapa da sala/bairro até um lugar secreto",
    mediaBrief: { why: "Mapa torna preposição visível e testável", task: "Ouvir direções e traçar o caminho no mapa", alt: "Mapa simples de bairro com escola, mercado e banco" },
  },
  {
    title: "Comida, compras e dinheiro",
    canDo: ["Pedir comida e bebida", "Perguntar preço", "Comprar itens simples"],
    vocabulary: ["food and drinks", "How much is it?", "cheap/expensive", "a/an/some", "menu"],
    grammar: "Would like, some/any em pedidos, preços e moedas",
    pronunciation: "Preços falados (reais/centavos em inglês)",
    weekFocus: ["Comidas e bebidas", "No café/restaurante", "Preços e compras", "Mercado da turma: comprar e vender"],
    finalTask: "Role-play completo: pedir, pagar e agradecer no café",
    mediaBrief: { why: "Cardápio realista carrega preço e escolha da tarefa", task: "Ler o cardápio, escolher e pedir dentro do orçamento", alt: "Cardápio simples com itens e preços" },
  },
  {
    title: "Trabalho, estudos e habilidades",
    canDo: ["Falar do meu trabalho/estudo", "Dizer o que sei fazer", "Perguntar sobre profissões"],
    vocabulary: ["jobs", "workplace", "can/can't", "speak/read/write", "busy/free"],
    grammar: "Can para habilidade, present simple he/she + -s",
    pronunciation: "can × can't (vogal e força)",
    weekFocus: ["Profissões", "Um dia de trabalho", "Habilidades com can", "Apresentar um profissional"],
    finalTask: "Apresentar sua ocupação e 3 habilidades; responder 2 perguntas",
    mediaBrief: { why: "Cena de trabalho sustenta inferir profissão e habilidade", task: "Olhar a cena: What is her job? What can she do?", alt: "Pessoa trabalhando com ferramentas da profissão visíveis" },
  },
  {
    title: "Tempo livre, gostos e planos",
    canDo: ["Dizer do que gosto/não gosto", "Convidar alguém", "Falar de planos simples"],
    vocabulary: ["hobbies", "like/love/hate", "music/film/sport", "today/tomorrow/weekend"],
    grammar: "Like + -ing, Let's…, be going to (planos próximos)",
    pronunciation: "-ing final sem vogal extra",
    weekFocus: ["Gostos e hobbies", "Esporte e música", "Convites e respostas", "Planejar o fim de semana em grupo"],
    finalTask: "Combinar um programa de fim de semana com a turma",
    mediaBrief: { why: "Cartaz de evento ancora convite, dia e hora", task: "Ler o cartaz e aceitar/recusar com motivo", alt: "Cartaz de evento com dia, hora e lugar" },
  },
  {
    title: "Saúde, corpo e clima",
    canDo: ["Dizer como me sinto", "Falar de dor/doença simples", "Descrever o tempo"],
    vocabulary: ["body parts", "headache/tired/hungry", "sunny/rainy/hot/cold", "seasons"],
    grammar: "I have / I feel, It's + clima, should (conselho simples)",
    pronunciation: "Partes do corpo com ritmo e gesto",
    weekFocus: ["Corpo e sensações", "Na farmácia/médico", "Clima e estações", "Conselhos para um colega doente"],
    finalTask: "Consulta simulada: sintomas, perguntas e conselho",
    mediaBrief: { why: "Termômetro/ícone de clima liga sensação e palavra", task: "Ouvir a previsão e escolher a roupa do dia", alt: "Ícones de sol, chuva e termômetro" },
  },
  {
    title: "Ontem e histórias curtas",
    canDo: ["Falar do fim de semana passado", "Contar uma sequência simples", "Perguntar sobre ontem"],
    vocabulary: ["yesterday/last night", "went/saw/ate", "first/then/after that", "happy/tired"],
    grammar: "Past simple be (was/were) e verbos frequentes (went, saw, had, ate)",
    pronunciation: "-ed final (worked/played/wanted)",
    weekFocus: ["Was/were e ontem", "Verbos do passado frequentes", "Sequência com first/then", "Contar meu fim de semana"],
    finalTask: "História oral de 6 frases sobre um dia marcante",
    mediaBrief: { why: "Linha do tempo visual ordena o passado sem decorar regra", task: "Ordenar as imagens e contar com first/then", alt: "Quatro quadros de um dia em sequência" },
  },
  {
    title: "Viagem, futuro e revisão A1",
    canDo: ["Pedir informações em viagem", "Falar de planos futuros", "Revisar e demonstrar o A1 completo"],
    vocabulary: ["ticket/hotel/airport", "next week/next year", "I want to…", "review: all units"],
    grammar: "Want to + verbo, be going to (revisão), revisão geral A1",
    pronunciation: "Revisão dos sons difíceis do ano (th, -ed, can/can't)",
    weekFocus: ["Transporte e hotel", "Planos e sonhos", "Revisão em estações (4 habilidades)", "Mostra final A1 + certificado"],
    finalTask: "Mostra final: apresentação + conversa + leitura + escrita curta",
    mediaBrief: { why: "Bilhete/painel realista ancora informação de viagem", task: "Ler o bilhete: Where? When? How much?", alt: "Bilhete de viagem com destino, data e preço" },
  },
];

export interface A1SessionStep {
  esaStage: A1EsaStage;
  skill: A1Skill;
  minutes: number;
  /** O que acontece; conteúdo fino é preenchimento/aprovação de Anderson. */
  activity: string;
}

export interface A1Material {
  title: string;
  audience: MaterialAudience;
  kind: MaterialKind;
  phase: SessionPhase;
}

export interface A1Session {
  order: number;
  unit: number;
  week: number;
  mode: "online" | "presencial";
  minutes: number;
  title: string;
  objectiveStudent: string;
  steps: A1SessionStep[];
  materials: A1Material[];
  /** Só professor: roteiro de condução e plano B. */
  teacherScript: string;
  planB: string;
}

function onlineSession(unit: A1UnitSpec, unitIndex: number, week: number): A1Session {
  const focus = unit.weekFocus[week - 1];
  return {
    order: unitIndex * 8 + (week - 1) * 2 + 1,
    unit: unitIndex + 1,
    week,
    mode: "online",
    minutes: A1_COURSE.onlineMinutesPerWeek,
    title: `Unidade ${unitIndex + 1} · Semana ${week} online — ${focus}`,
    objectiveStudent: `Preparar: ${focus.toLowerCase()} (${unit.canDo[0].toLowerCase()})`,
    steps: [
      { esaStage: "engage", skill: "vocabulary", minutes: 10, activity: `Imagem/cena da unidade com pergunta de previsão; palavras-alvo: ${unit.vocabulary.slice(0, 3).join(", ")}` },
      { esaStage: "study", skill: "listening", minutes: 15, activity: "Áudio curto com tarefa antes/durante/depois; transcrição só após responder" },
      { esaStage: "study", skill: "reading", minutes: 15, activity: "Texto curto A1 com perguntas e palavra clicável" },
      { esaStage: "study", skill: "grammar", minutes: 10, activity: `Forma em contexto: ${unit.grammar}` },
      { esaStage: "activate", skill: "writing", minutes: 10, activity: "Escrita curta guiada (frase-modelo) para trazer à aula presencial" },
    ],
    materials: [
      { title: "Trilha online da semana (aluno)", audience: "aluno", kind: "leitura", phase: "antes" },
      { title: "Áudio da semana com tarefa (aluno)", audience: "aluno", kind: "audio", phase: "antes" },
      { title: "Transcrição e gabarito da trilha (professor)", audience: "professor", kind: "gabarito", phase: "antes" },
    ],
    teacherScript: "Conferir conclusão da trilha antes da presencial; anotar dúvidas recorrentes para abrir a aula.",
    planB: "Sem internet: aluno faz a folha impressa equivalente e traz à presencial.",
  };
}

function inPersonSession(unit: A1UnitSpec, unitIndex: number, week: number): A1Session {
  const focus = unit.weekFocus[week - 1];
  const closing = week === 4;
  return {
    order: unitIndex * 8 + (week - 1) * 2 + 2,
    unit: unitIndex + 1,
    week,
    mode: "presencial",
    minutes: A1_COURSE.inPersonMinutesPerWeek,
    title: `Unidade ${unitIndex + 1} · Semana ${week} presencial — ${focus}`,
    objectiveStudent: closing ? unit.finalTask : `Praticar em sala: ${focus.toLowerCase()}`,
    steps: [
      { esaStage: "engage", skill: "speaking", minutes: 10, activity: "Abertura ligada à vida do aluno + dúvidas da trilha online" },
      { esaStage: "study", skill: "grammar", minutes: 15, activity: `Estudo guiado: ${unit.grammar}; pronúncia: ${unit.pronunciation}` },
      { esaStage: "study", skill: "listening", minutes: 10, activity: "Escuta em sala com tarefa e conferência em dupla" },
      { esaStage: "activate", skill: "speaking", minutes: 20, activity: closing ? unit.finalTask : `Tarefa de fala em dupla: ${focus}` },
      { esaStage: "activate", skill: "writing", minutes: 5, activity: "Exit ticket: 2–3 frases do dia + reflexão curta" },
    ],
    materials: [
      { title: "Folha da aula presencial (aluno, imprimível P&B)", audience: "aluno", kind: "worksheet", phase: "durante" },
      { title: "Roteiro da aula + gabarito + rubrica (professor)", audience: "professor", kind: "gabarito", phase: "durante" },
      { title: "Fixação pós-aula: flashcards e speaking gravado (aluno)", audience: "aluno", kind: "extra", phase: "depois" },
    ],
    teacherScript: "ESA sem regressão; correção focada na forma do dia; fechar com exit ticket e prévia da semana seguinte.",
    planB: "Sem projetor/internet: folha impressa + áudio no celular do professor; tarefa de fala igual.",
  };
}

export const A1_SESSIONS: A1Session[] = A1_UNITS.flatMap((unit, unitIndex) =>
  [1, 2, 3, 4].flatMap((week) => [
    onlineSession(unit, unitIndex, week),
    inPersonSession(unit, unitIndex, week),
  ]),
);

export const A1_COURSE_PLAN = {
  summary:
    "Inglês tradicional A1 completo em 1 ano semipresencial: 2h/semana (1h online guiada + 1h presencial), 40 semanas letivas, 10 unidades, quatro habilidades integradas por ESA.",
  generalObjectives: A1_UNITS.flatMap((unit) => unit.canDo),
  expectedOutcome:
    "Ao final, o aluno demonstra os can-do A1 das 10 unidades em mostra final (fala, escuta, leitura e escrita curta).",
  methodology:
    "Semipresencial: online prepara (escuta/leitura/forma), presencial ativa (fala em sala); ESA em toda sessão; imagem útil com porquê em toda unidade.",
  assessment:
    "Formativa semanal (exit ticket + trilha), checkpoints nas unidades 2/4/6/8 e mostra final na unidade 10; nota em branco nunca vira zero.",
  references: [] as string[],
};

/** Mídia já licenciada e registrada que serve à Unidade 1 (pacote 24/12). */
export const A1_LICENSED_MEDIA_REFS = [
  { id: "A1-AUD-1", unit: 1, license: "own-work", note: "Áudio de apresentação; voz sintética de estudo, voz humana é decisão de Anderson" },
  { id: "A1-AUD-2", unit: 1, license: "own-work", note: "Palavras-alvo com frase para shadowing" },
  { id: "A1-VID-1", unit: 1, license: "own-work", note: "Vídeo curto de cumprimento 640×360" },
  { id: "A1-IMG-1", unit: 1, license: "own-work", note: "Diagrama de encontro com alt" },
  { id: "A1-IMG-2", unit: 1, license: "own-work", note: "Cartões palavra–significado com alt" },
  { id: "AMB-1", unit: 1, license: "Public domain", note: "Ambiente de sala de aula, rcrossley via Wikimedia Commons" },
] as const;

/** Lacunas honestas do molde: nada aqui se declara pronto para vender. */
export function a1CourseGaps(): string[] {
  return [
    "decisões D0–D6 pendentes de Anderson (painel nesta página); recomendada não é aprovada",
    "núcleo deste molde (10u/80h) diverge do seed 12u/96h até D0 decidir",
    "preço não definido (decisão de Anderson; molde sem valor)",
    "conteúdo fino das 80 sessões a aprovar/preencher por Anderson",
    "áudios/textos/imagens das unidades 2–10 só em brief, sem arquivo licenciado",
    "gabaritos e rubricas a escrever em arquivo do professor, fora do aluno",
    "calendário real (dia/horário, recessos) e turma a definir",
    "curso ainda não criado no banco nem na vitrine; esta é a estrutura do molde",
  ];
}

/** Projeção do aluno: sem roteiro, plano B nem material do professor. */
export function a1StudentProjection() {
  return A1_SESSIONS.map((session) => ({
    order: session.order,
    unit: session.unit,
    week: session.week,
    mode: session.mode,
    minutes: session.minutes,
    title: session.title,
    objectiveStudent: session.objectiveStudent,
    steps: session.steps.map(({ esaStage, skill, minutes }) => ({ esaStage, skill, minutes })),
    materials: session.materials.filter((material) => material.audience === "aluno"),
  }));
}
