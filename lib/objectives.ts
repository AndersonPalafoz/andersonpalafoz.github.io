/**
 * Páginas por objetivo de estudo.
 *
 * Somente serviços e fatos já publicados no site (preços, formatos,
 * experimental, teste de nível e condições). Nenhum serviço novo,
 * nenhuma promessa de resultado em prazo fechado.
 */
export type Objective = {
  slug: string;
  /** Rótulo usado nos chips da home e na lista de /cursos. */
  label: string;
  path: string;
  metadataTitle: string;
  metadataDescription: string;
  heading: string;
  lede: string;
  /** Situações reais que a pessoa quer enfrentar em inglês. */
  situations: string[];
  /** O que é praticado em aula para esse objetivo. */
  practice: string[];
  /** Orientação de formato, sem inventar serviço: só os formatos publicados. */
  formatNote: string;
  whatsappMessage: string;
  faq: Array<{ question: string; answer: string }>;
};

export const OBJECTIVES: Objective[] = [
  {
    slug: "trabalho-e-entrevista",
    label: "Trabalho e entrevista",
    path: "/objetivos/trabalho-e-entrevista",
    metadataTitle: "Inglês para trabalho e entrevista | Anderson Palafoz",
    metadataDescription:
      "Aulas de inglês para trabalho e entrevista com Anderson Palafoz, em Salvador e online: apresentação, reuniões e mensagens no seu nível, do básico ao intermediário. Experimental online gratuita.",
    heading: "Inglês para trabalho e entrevista",
    lede: "Você pratica as situações do seu trabalho em inglês — apresentar-se, participar de reuniões, escrever mensagens e responder numa entrevista — no seu nível atual, do básico ao intermediário.",
    situations: [
      "Apresentar você e o seu trabalho com clareza",
      "Responder às perguntas mais comuns de uma entrevista",
      "Participar de reuniões e entender o que foi combinado",
      "Escrever mensagens e e-mails curtos e diretos",
    ],
    practice: [
      "Simulação de entrevista com perguntas e respostas no seu nível, com correção na hora",
      "Vocabulário e frases da sua área dentro de situações reais, não em lista solta",
      "Pronúncia e escuta trabalhadas em contexto, para você entender e ser entendido",
      "Revisão do que você já sabe, sem repetir conteúdo que já domina",
    ],
    formatNote:
      "Para objetivo específico e ritmo próprio, a aula individual costuma encaixar melhor: o conteúdo segue a sua rotina e as situações que você precisa enfrentar. Se você prefere rotina fixa e aprender em grupo, a turma online reúne alunos do mesmo nível.",
    whatsappMessage:
      "Olá, Anderson!\n\nMeu objetivo é inglês para trabalho e entrevista. Quero agendar uma aula experimental gratuita.",
    faq: [
      {
        question: "Preciso já falar inglês para começar?",
        answer:
          "Não. As aulas vão do básico ao intermediário e começam do seu nível atual. O teste gratuito de nível e a aula experimental online de cerca de 30 minutos mostram de onde partir.",
      },
      {
        question: "A aula é focada só em entrevista?",
        answer:
          "O foco segue o seu objetivo: entrevista, reuniões, mensagens e apresentação profissional entram conforme a sua necessidade, sempre dentro do seu nível. Na experimental, a gente define esse caminho juntos.",
      },
      {
        question: "Em quanto tempo fico pronto para uma entrevista?",
        answer:
          "Não prometo resultado em prazo fechado: depende do seu nível inicial, da frequência das aulas e do estudo entre elas. Na experimental, definimos uma meta realista para o seu objetivo.",
      },
    ],
  },
  {
    slug: "viagem-e-conversacao",
    label: "Viagem e conversação",
    path: "/objetivos/viagem-e-conversacao",
    metadataTitle: "Inglês para viagem e conversação | Anderson Palafoz",
    metadataDescription:
      "Aulas de inglês para viagem e conversação com Anderson Palafoz, em Salvador e online: situações reais para viajar e conversar, do básico ao intermediário. Experimental online gratuita.",
    heading: "Inglês para viagem e conversação",
    lede: "Você pratica as situações de uma viagem e da conversa do dia a dia em inglês — pedir informações, resolver imprevistos e conversar com mais segurança — no seu nível atual, do básico ao intermediário.",
    situations: [
      "Pedir informações e entender as respostas",
      "Resolver situações em hotel, restaurante e transporte",
      "Fazer pedidos, compras e pagamentos sem travar",
      "Conversar sobre você, sua rotina e seus planos",
    ],
    practice: [
      "Diálogos de situações reais de viagem, praticados em voz alta em toda aula",
      "Frases úteis aprendidas em contexto, para usar na hora em que precisar",
      "Escuta e pronúncia trabalhadas juntas, para entender respostas faladas",
      "Vocabulário do dia a dia organizado por situação, não em lista solta",
    ],
    formatNote:
      "Na aula individual, o conteúdo segue o seu roteiro e o seu ritmo. Na turma online, você pratica conversação com alunos do mesmo nível, com rotina fixa de 2 aulas por semana.",
    whatsappMessage:
      "Olá, Anderson!\n\nMeu objetivo é inglês para viagem e conversação. Quero agendar uma aula experimental gratuita.",
    faq: [
      {
        question: "Sou iniciante. Consigo acompanhar?",
        answer:
          "Consegue. As aulas começam do A1, com vocabulário e frases do dia a dia, e avançam nível a nível até o B2. O teste gratuito de nível mostra de onde partir.",
      },
      {
        question: "A aula é só conversação?",
        answer:
          "Você fala inglês em toda aula, mas com estudo junto: vocabulário, gramática e pronúncia entram em contexto, dentro das frases que você vai usar, com correção minha na hora.",
      },
      {
        question: "Em quanto tempo consigo viajar falando inglês?",
        answer:
          "Não prometo resultado em prazo fechado: depende do seu nível inicial, da frequência das aulas e do estudo entre elas. Na experimental, definimos uma meta realista para o seu objetivo.",
      },
    ],
  },
  {
    slug: "jovens-e-reforco-escolar",
    label: "Jovens e reforço escolar",
    path: "/objetivos/jovens-e-reforco-escolar",
    metadataTitle: "Inglês para jovens e reforço escolar | Anderson Palafoz",
    metadataDescription:
      "Aulas de inglês para jovens e reforço escolar com Anderson Palafoz, em Salvador e online: base sólida do básico ao intermediário, com acompanhamento de perto. Experimental online gratuita.",
    heading: "Inglês para jovens e reforço escolar",
    lede: "Aulas para jovens construírem uma base sólida em inglês e acompanharem a escola com mais segurança — vocabulário, gramática e fala trabalhados em contexto, do básico ao intermediário, com acompanhamento de perto.",
    situations: [
      "Entender o conteúdo de inglês da escola com mais segurança",
      "Organizar vocabulário e gramática que ficaram confusos",
      "Falar e escrever frases completas, não só palavras soltas",
      "Criar rotina de estudo entre uma aula e outra",
    ],
    practice: [
      "Explicação clara do conteúdo, em contexto e com exemplos do dia a dia",
      "Prática guiada em aula, com correção na hora e revisão do que foi estudado",
      "Fala e escuta em toda aula, para o inglês não ficar só no papel",
      "Acompanhamento de perto do progresso, nível a nível, do básico ao intermediário",
    ],
    formatNote:
      "Na aula individual, o ritmo segue o aluno e as dificuldades dele na escola. Na turma online, jovens do mesmo nível estudam juntos, com rotina fixa de 2 aulas por semana. Para aluno menor de 18 anos, a matrícula e o pagamento são feitos ou autorizados pelo responsável legal, que acompanha horários, faltas e progresso.",
    whatsappMessage:
      "Olá, Anderson!\n\nMeu objetivo é inglês para jovens e reforço escolar. Quero agendar uma aula experimental gratuita.",
    faq: [
      {
        question: "Adolescente pode estudar com você?",
        answer:
          "Pode. Para aluno menor de 18 anos, a matrícula e o pagamento são feitos ou autorizados pelo responsável legal, que acompanha horários, faltas e progresso, conforme os termos e condições.",
      },
      {
        question: "Como sei o nível do aluno?",
        answer:
          "Pelo teste gratuito de nível do site e pela aula experimental online de cerca de 30 minutos, em que confirmo o nível em conversa e indico o formato mais adequado.",
      },
      {
        question: "Vocês garantem nota na escola?",
        answer:
          "Não prometo nota nem resultado em prazo fechado. O trabalho é construir base e rotina de estudo, com acompanhamento de perto; o avanço depende também da frequência e do estudo entre as aulas.",
      },
    ],
  },
  {
    slug: "comecar-do-zero",
    label: "Começar do zero",
    path: "/objetivos/comecar-do-zero",
    metadataTitle: "Inglês do zero, do básico ao intermediário | Anderson Palafoz",
    metadataDescription:
      "Comece inglês do zero com Anderson Palafoz, em Salvador e online: fundamentos organizados nível a nível, do básico ao intermediário, com material digital incluído. Experimental online gratuita.",
    heading: "Começar inglês do zero",
    lede: "Se você nunca estudou inglês — ou estudou há muito tempo e quer retomar — as aulas organizam os fundamentos desde o A1 e avançam nível a nível até o B2, sem pular etapas e sem repetir o que você já sabe.",
    situations: [
      "Apresentar-se e falar da sua rotina",
      "Fazer pedidos e perguntas simples do dia a dia",
      "Entender frases curtas faladas e escritas",
      "Ganhar confiança para falar desde as primeiras aulas",
    ],
    practice: [
      "Vocabulário e frases do dia a dia desde o começo, sempre em contexto",
      "Gramática explicada dentro das frases que você vai usar, não como regra solta",
      "Fala e escuta em toda aula, no seu ritmo, com correção na hora",
      "Revisão constante do que já foi estudado, para a base ficar firme",
    ],
    formatNote:
      "Na aula individual, o ritmo é todo seu: avançamos quando a base estiver firme. Na turma online, você começa junto com alunos do mesmo nível, com rotina fixa de 2 aulas por semana.",
    whatsappMessage:
      "Olá, Anderson!\n\nQuero começar inglês do zero. Quero agendar uma aula experimental gratuita.",
    faq: [
      {
        question: "Nunca estudei inglês. Consigo acompanhar?",
        answer:
          "Consegue. As aulas começam do A1, com vocabulário e frases do dia a dia, e avançam nível a nível até o B2. A aula experimental online de cerca de 30 minutos mostra como funciona antes de você fechar qualquer plano.",
      },
      {
        question: "Já estudei antes e esqueci quase tudo. E agora?",
        answer:
          "O teste gratuito de nível e a experimental mostram de onde retomar, sem repetir o que você já sabe e sem pular o que ficou faltando.",
      },
      {
        question: "Em quanto tempo saio do zero?",
        answer:
          "Não prometo resultado em prazo fechado: depende da frequência das aulas e do estudo entre elas. Na experimental, definimos uma meta realista e o caminho nível a nível.",
      },
    ],
  },
];

export function objectiveBySlug(slug: string): Objective {
  const objective = OBJECTIVES.find((item) => item.slug === slug);
  if (!objective) throw new Error(`Objetivo desconhecido: ${slug}`);
  return objective;
}
