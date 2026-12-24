/**
 * Curso completo de Inglês A1 — 1 ano, 2h/semana, núcleo único.
 * Decisões D0–D6: Anderson aprovou as recomendadas em 24/12/2026
 * ("Recomendadas em tudo gates"). Este arquivo continua MOLDE INTERNO
 * (conteúdo por unidade ainda passa pelo ok em lotes do D6): aprovar
 * as decisões NÃO abre turma, vitrine nem acesso de aluno, e não cria
 * preço novo — priceBrl segue null até o portão separado da vitrine.
 * Sem gabarito no material do aluno; mídia só com ficha de licença
 * (nunca NC; ND só sem adaptar; BY-SA só com aprovação expressa dele).
 *
 * Desenho aprovado (D0-A): 12 unidades × 8 sessões = 96 sessões/96h,
 * 48 semanas letivas + 4 de revisão em 12 meses. Cada semana tem 2h:
 * 1h online guiada (antes: preparação + escuta/leitura) e 1h de
 * encontro (durante: ESA completo com fala), mais fixação curta
 * depois. Modalidade muda só a entrega, não o conteúdo. Primeira
 * turma (D1-B): EAD assistido — 1 sessão assíncrona + 1 encontro
 * online ao vivo por semana, dentro das 2h; EAD pleno e turma
 * presencial/semipresencial não lançam agora (D2). Quatro habilidades
 * em toda unidade.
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
  /** D0-A aprovado: 12 unidades × 8 sessões = 96h; 48 semanas + 4 de revisão. */
  units: 12,
  sessionsPerUnit: 8,
  totalSessions: 96,
  totalHours: 96,
  certificateHours: 96,
  teachingWeeks: 48,
  reviewWeeks: 4,
  hoursPerWeek: 2,
  onlineMinutesPerWeek: 60,
  inPersonMinutesPerWeek: 60,
  /**
   * D2 aprovado: só valores vigentes (turma online vigente para a
   * turma assistida; particular nos valores vigentes por hora/pacote).
   * Nenhum valor novo neste molde: priceBrl null até o portão da
   * vitrine, com autorização separada de Anderson.
   */
  priceBrl: null,
} as const;

export function a1DisplayModality() {
  return deriveDisplayModality({
    courseType: A1_COURSE.courseType,
    syncModality: A1_COURSE.syncModality,
  });
}

/**
 * Decisões D0–D6 do A1: painel interno só do professor.
 * Anderson aprovou as recomendadas em 24/12/2026 ("Recomendadas em
 * tudo gates"). Aprovar as decisões não abre turma, vitrine nem
 * acesso de aluno e não cria preço novo: conteúdo segue para o ok em
 * lotes (D6, U1 piloto primeiro) e a abertura continua decisão
 * expressa separada, depois do checklist de liberação. Sem gabarito.
 */
export interface A1Decision {
  id: "D0" | "D1" | "D2" | "D3" | "D4" | "D5" | "D6";
  title: string;
  status: "APROVADA_RECOMENDADA";
  approvedAt: "2026-12-24";
  recommended: string;
  alternatives: string;
  impact: string;
}

export const A1_DECISIONS: A1Decision[] = [
  {
    id: "D0",
    title: "Núcleo único do curso",
    status: "APROVADA_RECOMENDADA",
    approvedAt: "2026-12-24",
    recommended:
      "12 unidades × 8 sessões = 96h nas modalidades; modalidade muda só a entrega. Molde interno refeito para 12/96; importar no banco é passo seguinte, como rascunho desligado.",
    alternatives: "10u/80h (reescreve banco/provas/materiais) ou núcleos diferentes por modalidade (não recomendado).",
    impact: "Carga do certificado: 96h. Banco de 252 itens, 17 provas e materiais num núcleo só.",
  },
  {
    id: "D1",
    title: "EAD pleno × assistido",
    status: "APROVADA_RECOMENDADA",
    approvedAt: "2026-12-24",
    recommended:
      "Assistido na primeira turma, dentro das 2h/semana: 1 sessão assíncrona + 1 encontro online ao vivo. EAD pleno não lança agora.",
    alternatives: "Pleno (2 assíncronas) ou pleno + clínica quinzenal/mensal com carga extra declarada.",
    impact: "Define calendário/chamada do encontro, teto de turma e fila de correção de speaking/writing.",
  },
  {
    id: "D2",
    title: "Preço e enquadramento por modalidade",
    status: "APROVADA_RECOMENDADA",
    approvedAt: "2026-12-24",
    recommended:
      "Só valores já seus/publicados: turma assistida na turma online vigente e trilha particular nos valores vigentes por hora/pacote. Pleno e turma presencial/semipresencial não lançam; “turmas só online” fica mantida.",
    alternatives: "Preço próprio para o pleno ou turma presencial/semipresencial com local/tamanho/valor novos — decisão sua, nada presumido.",
    impact: "Vitrine/produto no Stripe só depois dos portões de conteúdo/mídia e de autorização separada. Até lá, preço null neste molde.",
  },
  {
    id: "D3",
    title: "Voz dos áudios",
    status: "APROVADA_RECOMENDADA",
    approvedAt: "2026-12-24",
    recommended:
      "Sua voz nos textos-modelo e palavras-alvo (1 gravação por unidade); sintética só em drill repetitivo identificado. A voz sintética da U1 é só molde de estudo.",
    alternatives: "Sintética em tudo ou outra voz humana licenciada.",
    impact: "Mídia só own-work/domínio público/CC BY com ficha; nunca NC; ND só sem adaptar; BY-SA só com seu ok.",
  },
  {
    id: "D4",
    title: "Evidência mínima do certificado",
    status: "APROVADA_RECOMENDADA",
    approvedAt: "2026-12-24",
    recommended:
      "Pacote de evidências: pelo menos 9/12 unidades com speaking + writing corrigidos, prova final realizada e participação ≥ 75% dos encontros ao vivo. Nota vazia nunca vira 0.",
    alternatives: "Só conclusão da trilha (certifica clique) ou só prova final.",
    impact: "Certificado verificável de 96h (D0); sua assinatura continua pendente de você mandar.",
  },
  {
    id: "D5",
    title: "Rubrica de writing (e speaking)",
    status: "APROVADA_RECOMENDADA",
    approvedAt: "2026-12-24",
    recommended:
      "Rubricas separadas, 4 critérios × 0–5, feedback + 1 reescrita/regravação. Writing: tarefa, vocabulário, gramática-alvo, organização/ortografia. Speaking troca ortografia por pronúncia inteligível.",
    alternatives: "Rubrica única atual ou escala menor 0–2 por critério.",
    impact: "Rubrica é material do professor; aluno vê nota/feedback, nunca gabarito.",
  },
  {
    id: "D6",
    title: "Aprovação unidade a unidade",
    status: "APROVADA_RECOMENDADA",
    approvedAt: "2026-12-24",
    recommended:
      "U1 como piloto completo para seu ok, depois lotes U2–U4, U5–U8 e U9–U12 com o mesmo critério de aceite. Nenhuma unidade está aprovada ainda.",
    alternatives: "Aprovar em outra ordem/lotes — ok continua expresso por lote.",
    impact: "Aprovar conteúdo não libera aluno nem abre turma; abertura é decisão expressa separada.",
  },
];

/**
 * Regras aprovadas D1–D6 em forma executável (só professor/interno).
 * Nada aqui libera aluno, vitrine, turma ou preço: são os parâmetros
 * que os próximos portões (conteúdo em lotes, seed desligado,
 * projeção do aluno, vitrine) devem respeitar.
 */
export const A1_APPROVED_RULES = {
  /** D1-B: primeira turma EAD assistida, dentro das 2h/semana. */
  firstClassDelivery: {
    mode: "ead_assistido",
    asyncSessionsPerWeek: 1,
    liveOnlineMinutesPerWeek: 60,
    eadPlenoLaunchesNow: false,
    inPersonOrBlendedClassLaunchesNow: false,
  },
  /** D2: enquadrar só nos valores vigentes; nenhum valor novo aqui. */
  pricingFrame: {
    assistedClass: "turma_online_vigente",
    privateTrack: "valores_vigentes_por_hora_e_pacote",
    newPriceCreated: false,
    classesOnlineOnlyRuleKept: true,
  },
  /** D3-A: voz de Anderson nos modelos; sintética só em drill identificado. */
  audioVoice: {
    modelTextsAndTargetWords: "voz_de_anderson",
    syntheticOnlyForIdentifiedDrill: true,
    unit1SyntheticIsStudyDraftOnly: true,
  },
  /** D4-A: certificado por evidência demonstrada, nunca por clique. */
  certificateEvidence: {
    minUnitsWithCorrectedSpeakingAndWriting: 9,
    totalUnits: 12,
    finalExamRequired: true,
    minLiveParticipation: 0.75,
    emptyGradeNeverBecomesZero: true,
    certificateHours: 96,
    signatureStillPendingFromAnderson: true,
  },
  /** D5-A: rubricas separadas, 4 critérios 0–5, 1 reescrita/regravação. */
  rubrics: {
    writingCriteria: ["cumprimento_da_tarefa", "vocabulario_da_unidade", "gramatica_alvo", "organizacao_e_ortografia_inteligivel"],
    speakingCriteria: ["cumprimento_da_tarefa", "vocabulario_da_unidade", "gramatica_alvo", "pronuncia_inteligivel"],
    scalePerCriterion: "0-5",
    rewritesOrRerecordingsAfterFeedback: 1,
    rubricIsTeacherOnly: true,
  },
  /** D6: aprovação de conteúdo em lotes; abertura é decisão separada. */
  contentApproval: {
    pilotUnit: 1,
    lots: ["U1 piloto", "U2-U4", "U5-U8", "U9-U12"],
    anyUnitApprovedYet: false,
    openingClassOrStorefrontAuthorized: false,
  },
} as const;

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

/**
 * Núcleo único aprovado (D0-A): 12 unidades na ordem do núcleo
 * completo (apresentações → família/casa → rotina → comida/compras →
 * cidade → pessoas/roupas → tempo livre → clima/planos → passado →
 * viagem → saúde → projeto final). Estrutura de molde interno:
 * conteúdo fino de cada unidade ainda passa pelo ok em lotes do D6
 * (U1 piloto primeiro); nenhuma unidade está aprovada ainda.
 */
export const A1_UNITS: A1UnitSpec[] = [
  {
    title: "Hello! Who are you? — Apresentações e sala de aula",
    canDo: ["Cumprimentar e me apresentar", "Dizer nome, origem e ocupação", "Pedir ajuda em sala"],
    vocabulary: ["hello/goodbye", "name", "from", "teacher/student", "please/thank you", "numbers 0–20"],
    grammar: "Verb be (am/is/are), pronomes sujeito, perguntas What is your name? / Where are you from?",
    pronunciation: "Sons iniciais, alfabeto e soletrar o nome",
    weekFocus: ["Cumprimentos e nome", "Origem e ocupação", "Números e telefone", "Linguagem de sala + miniapresentação"],
    finalTask: "Ficha de apresentação + apresentar-se a um colega novo e apresentar o colega à turma",
    mediaBrief: { why: "Prever linguagem do encontro antes de ouvir", task: "Hello ou Goodbye? Ouvir e completar Nice to ___ you", alt: "Duas pessoas se cumprimentando; balão diz Hello" },
  },
  {
    title: "My family and my home — Família e casa",
    canDo: ["Falar da família", "Descrever minha casa", "Perguntar idade e relação"],
    vocabulary: ["family members", "age", "rooms", "furniture", "numbers 21–100"],
    grammar: "Have got, possessivos (my/your/his/her), there is / there are, How old is…?",
    pronunciation: "th em mother/father/brother; plural -s",
    weekFocus: ["Membros da família", "Idades e números grandes", "Cômodos e móveis", "Foto da família e da casa: apresentar e responder"],
    finalTask: "Apresentar uma foto (real ou desenhada) da família e descrever a casa em frases curtas",
    mediaBrief: { why: "Ligar pessoa–relação–idade e cômodo–móvel na imagem sustenta a descrição", task: "Ouvir e apontar quem é quem e onde fica cada móvel", alt: "Árvore de família com retratos e planta simples de uma casa" },
  },
  {
    title: "My day — Rotina e horários",
    canDo: ["Dizer as horas", "Descrever meu dia", "Perguntar sobre rotina"],
    vocabulary: ["wake up/get up", "breakfast/lunch/dinner", "work/study", "always/usually/sometimes/never", "days of the week"],
    grammar: "Present simple (I/you/we/they e he/she + -s), advérbios de frequência, at + hora, on + dia",
    pronunciation: "Palavras de rotina com sílaba forte marcada",
    weekFocus: ["Horas e relógio", "Manhã e tarde", "Noite e fim de semana", "Comparar rotinas em dupla"],
    finalTask: "Agenda da semana + entrevistar o colega e relatar 4 diferenças de rotina",
    mediaBrief: { why: "Relógio visual ancora at + hora sem tradução", task: "Look at the clock. What time is breakfast?", alt: "Relógio analógico marcando sete horas ao lado de café da manhã" },
  },
  {
    title: "Food and shopping — Comida, compras e dinheiro",
    canDo: ["Pedir comida e bebida", "Perguntar preço", "Comprar itens simples"],
    vocabulary: ["food and drinks", "How much is it?", "cheap/expensive", "a/an/some", "menu"],
    grammar: "Would like, some/any e how much/many em pedidos, preços e moedas",
    pronunciation: "Preços falados (reais/centavos em inglês)",
    weekFocus: ["Comidas e bebidas", "No café/restaurante", "Preços e compras", "Mercado da turma: comprar e vender"],
    finalTask: "Lista de compras + role-play completo: pedir, pagar e agradecer no café",
    mediaBrief: { why: "Cardápio realista carrega preço e escolha da tarefa", task: "Ler o cardápio, escolher e pedir dentro do orçamento", alt: "Cardápio simples com itens e preços" },
  },
  {
    title: "Places in my city — Lugares da cidade e caminhos",
    canDo: ["Dizer onde ficam lugares", "Perguntar e dar direções simples", "Descrever meu bairro"],
    vocabulary: ["near/next to/opposite", "bank/market/school", "left/right/straight", "street/corner"],
    grammar: "There is / there are (revisão em contexto), preposições de lugar, imperativos de direção",
    pronunciation: "There is × there are em fala ligada",
    weekFocus: ["Minha rua e bairro", "Lugares da cidade", "Perto, ao lado, em frente", "Mapa: dar e seguir direções"],
    finalTask: "Mapa do bairro + guiar o colega no mapa até um lugar secreto",
    mediaBrief: { why: "Mapa torna preposição visível e testável", task: "Ouvir direções e traçar o caminho no mapa", alt: "Mapa simples de bairro com escola, mercado e banco" },
  },
  {
    title: "People and clothes — Pessoas e roupas",
    canDo: ["Descrever pessoas de forma simples", "Falar de roupas e cores", "Dizer o que alguém está fazendo agora"],
    vocabulary: ["tall/short", "hair/eyes", "clothes", "colours", "wearing"],
    grammar: "Present continuous (be + -ing) para agora/roupa, adjetivos antes do substantivo",
    pronunciation: "-ing final sem vogal extra; cores com sílaba forte marcada",
    weekFocus: ["Aparência simples", "Roupas e cores", "O que ele/ela está vestindo", "Descrever e adivinhar quem é"],
    finalTask: "Descrição de uma pessoa (fala + texto curto) para a turma adivinhar quem é",
    mediaBrief: { why: "Imagem de pessoas com roupas distintas sustenta adjetivo + cor sem tradução", task: "Ouvir a descrição e apontar a pessoa certa", alt: "Quatro pessoas com roupas e cores diferentes" },
  },
  {
    title: "Free time — Tempo livre, gostos e habilidades",
    canDo: ["Dizer do que gosto/não gosto", "Dizer o que sei fazer", "Convidar alguém"],
    vocabulary: ["hobbies", "like/love/hate", "music/film/sport", "can/can't", "today/tomorrow/weekend"],
    grammar: "Like/love/hate + -ing, can/can't para habilidade, Let's… (convite)",
    pronunciation: "can × can't (vogal e força)",
    weekFocus: ["Gostos e hobbies", "Esporte e música", "Habilidades com can", "Convites e respostas"],
    finalTask: "Perfil de gostos + combinar um programa de fim de semana com a turma",
    mediaBrief: { why: "Cartaz de evento ancora convite, dia e hora", task: "Ler o cartaz e aceitar/recusar com motivo", alt: "Cartaz de evento com dia, hora e lugar" },
  },
  {
    title: "Weather and seasons — Clima, estações e planos",
    canDo: ["Descrever o tempo", "Falar das estações", "Falar de planos próximos"],
    vocabulary: ["sunny/rainy/hot/cold", "seasons", "clothes for the weather", "next week"],
    grammar: "It's + clima, be going to (planos próximos)",
    pronunciation: "Palavras de clima com ritmo e gesto",
    weekFocus: ["Clima de hoje", "Estações e roupas", "Planos com going to", "Previsão da semana da turma"],
    finalTask: "Previsão da semana (fala + texto curto) com um plano para cada dia",
    mediaBrief: { why: "Ícone de clima liga sensação, roupa e palavra", task: "Ouvir a previsão e escolher a roupa do dia", alt: "Ícones de sol, chuva e termômetro" },
  },
  {
    title: "Yesterday — Ontem e histórias curtas",
    canDo: ["Falar do fim de semana passado", "Contar uma sequência simples", "Perguntar sobre ontem"],
    vocabulary: ["yesterday/last night", "went/saw/ate", "first/then/after that", "happy/tired"],
    grammar: "Past simple be (was/were) e verbos frequentes regulares e irregulares comuns (went, saw, had, ate)",
    pronunciation: "-ed final (worked/played/wanted)",
    weekFocus: ["Was/were e ontem", "Verbos do passado frequentes", "Sequência com first/then", "Contar meu fim de semana"],
    finalTask: "Diário de ontem + história oral de 6 frases sobre um dia marcante",
    mediaBrief: { why: "Linha do tempo visual ordena o passado sem decorar regra", task: "Ordenar as imagens e contar com first/then", alt: "Quatro quadros de um dia em sequência" },
  },
  {
    title: "Travel — Viagem e transporte",
    canDo: ["Pedir informações em viagem", "Falar de transporte e hotel", "Comparar opções simples"],
    vocabulary: ["ticket/hotel/airport", "bus/train/plane", "near/far", "I want to…"],
    grammar: "Past simple em perguntas (revisão), should (conselho de viagem), comparativos simples",
    pronunciation: "Perguntas de informação com entonação clara",
    weekFocus: ["Transporte", "Hotel e aeroporto", "Comparar preços e distâncias", "Roteiro de viagem em dupla"],
    finalTask: "Roteiro de viagem curto apresentado à turma, com perguntas e respostas",
    mediaBrief: { why: "Bilhete/painel realista ancora informação de viagem", task: "Ler o bilhete: Where? When? How much?", alt: "Bilhete de viagem com destino, data e preço" },
  },
  {
    title: "Health and body — Saúde, corpo e conselhos",
    canDo: ["Dizer como me sinto", "Falar de dor/doença simples", "Dar conselhos simples"],
    vocabulary: ["body parts", "headache/tired/hungry", "doctor/pharmacy", "rest/water"],
    grammar: "Have got para dor, I feel, should/shouldn't, imperativos de conselho",
    pronunciation: "Partes do corpo com ritmo e gesto",
    weekFocus: ["Corpo e sensações", "Dor e sintomas", "Na farmácia/médico", "Conselhos para um colega doente"],
    finalTask: "Cartão de conselhos + consulta simulada: sintomas, perguntas e conselho",
    mediaBrief: { why: "Imagem do corpo com pontos marcados liga sintoma e palavra", task: "Ouvir o sintoma e apontar a parte do corpo", alt: "Silhueta humana com partes do corpo nomeadas" },
  },
  {
    title: "My year in English — Revisão geral e projeto final",
    canDo: ["Revisar e demonstrar o A1 completo", "Apresentar meu ano em inglês", "Conversar sobre rotina, passado e planos"],
    vocabulary: ["review: all units", "my year", "next year", "thank you"],
    grammar: "Revisão integrada: be, present simple/continuous, past simple, going to, can",
    pronunciation: "Revisão dos sons difíceis do ano (th, -ed, can/can't)",
    weekFocus: ["Revisão em estações: escuta e leitura", "Revisão em estações: fala e escrita", "Preparar o projeto final", "Mostra final A1 + evidências do certificado"],
    finalTask: "Projeto final: apresentação gravada + texto, com conversa, leitura e escrita curta",
    mediaBrief: { why: "Linha do tempo do ano ancora a revisão das 12 unidades", task: "Escolher 4 momentos do ano e contar um de cada", alt: "Linha do tempo com doze marcos, um por unidade" },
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
    "Inglês tradicional A1 completo em 1 ano, núcleo único de 12 unidades/96h: 2h/semana (1h online guiada + 1h de encontro), 48 semanas letivas + 4 de revisão, quatro habilidades integradas por ESA. Primeira turma: EAD assistido (D1-B).",
  generalObjectives: A1_UNITS.flatMap((unit) => unit.canDo),
  expectedOutcome:
    "Ao final, o aluno demonstra os can-do A1 das 12 unidades no projeto final (fala, escuta, leitura e escrita curta).",
  methodology:
    "Modalidade muda só a entrega: sessão assíncrona prepara (escuta/leitura/forma), encontro ativa (fala com Anderson); ESA em toda sessão; imagem útil com porquê em toda unidade; voz de Anderson nos textos-modelo e palavras-alvo (D3-A).",
  assessment:
    "Formativa semanal (exit ticket + trilha), 1 speaking + 1 writing corrigidos por unidade com rubricas separadas 0–5 e 1 reescrita/regravação (D5-A); certificado de 96h por evidência (D4-A): pelo menos 9/12 unidades completas, prova final realizada e participação ≥ 75% dos encontros ao vivo; nota em branco nunca vira zero.",
  references: [] as string[],
};

/** Mídia já licenciada e registrada que serve à Unidade 1 (pacote 24/12). */
export const A1_LICENSED_MEDIA_REFS = [
  { id: "A1-AUD-1", unit: 1, license: "own-work", note: "Áudio de apresentação; voz sintética só de estudo — substituir pela voz de Anderson (D3-A aprovado)" },
  { id: "A1-AUD-2", unit: 1, license: "own-work", note: "Palavras-alvo com frase para shadowing" },
  { id: "A1-VID-1", unit: 1, license: "own-work", note: "Vídeo curto de cumprimento 640×360" },
  { id: "A1-IMG-1", unit: 1, license: "own-work", note: "Diagrama de encontro com alt" },
  { id: "A1-IMG-2", unit: 1, license: "own-work", note: "Cartões palavra–significado com alt" },
  { id: "AMB-1", unit: 1, license: "Public domain", note: "Ambiente de sala de aula, rcrossley via Wikimedia Commons" },
] as const;

/** Lacunas honestas do molde: nada aqui se declara pronto para vender. */
export function a1CourseGaps(): string[] {
  return [
    "decisões D0–D6 aprovadas nas recomendadas (24/12/2026); aprovar decisão não abre turma, vitrine nem aluno",
    "conteúdo das 12 unidades ainda sem ok: U1 piloto primeiro, depois lotes U2–U4, U5–U8, U9–U12 (D6)",
    "preço sem valor novo neste molde (priceBrl null); vitrine/Stripe só em portão separado com autorização de Anderson",
    "áudios na voz de Anderson a gravar por unidade (D3-A); U1 sintética é só molde de estudo",
    "áudios/textos/imagens das unidades 2–12 só em brief, sem arquivo licenciado",
    "gabaritos e rubricas em arquivo do professor, fora do aluno; rubrica aprovada é material do professor (D5-A)",
    "assinatura do certificado ainda pendente de Anderson mandar (D4-A); dia/horário e calendário da turma a definir",
    "seed 12/96 ainda não importado no banco; curso não criado nem na vitrine — este é o molde interno",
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
