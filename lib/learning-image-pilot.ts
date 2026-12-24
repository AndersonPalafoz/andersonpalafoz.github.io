import { OWN_WORK_LICENSE, type LearningImage } from "@/lib/learning-image";

/**
 * Piloto de imagens úteis para iniciantes (autorizado por Anderson em
 * 23/12/2026, ainda sem publicação): Guia do TH, Guia de Sobrevivência A1
 * e uma sessão A1 "começar do zero".
 *
 * Todos os diagramas são próprios, criados para o site nesta frente —
 * nenhum arquivo externo, nenhum custo, nenhum cadastro e nenhuma licença
 * inventada. Foto externa só entra depois, com autor/licença/versão
 * conferidos no arquivo (ver lib/learning-image.ts).
 */

const OWN = {
  credit: "Diagrama próprio de Anderson Palafoz, criado para o site",
  license: OWN_WORK_LICENSE,
  licenseVersion: null,
  licenseUrl: null,
  modifications: "Nenhuma; arquivo original em SVG editável",
  checkedAt: "2026-12-23",
  status: "ready",
  decorative: false,
  width: 720,
  height: 450,
  zoomSrc: null,
} as const;

function ownImage(
  partial: Omit<
    LearningImage,
    | "credit"
    | "license"
    | "licenseVersion"
    | "licenseUrl"
    | "modifications"
    | "checkedAt"
    | "status"
    | "decorative"
    | "width"
    | "height"
    | "zoomSrc"
    | "src"
    | "sourceUrl"
  > & { file: string },
): LearningImage {
  const { file, ...rest } = partial;
  const path = `/imagens-aprendizagem/${file}`;
  return { ...OWN, ...rest, src: path, sourceUrl: path };
}

export const LEARNING_IMAGE_PILOT: LearningImage[] = [
  ownImage({
    id: "th-diagrama",
    surface: "th",
    level: "A1–B2",
    purpose: "contrastar",
    why: "Sem ver a língua entre os dentes, o aluno tenta o TH como /t/ ou /s/; o diagrama mostra a posição que o texto só descreve.",
    learningObjective: "Distinguir /θ/ surdo de /ð/ sonoro pela posição da língua e pelo ar/voz.",
    taskPrompt: "Aponte língua e dentes no diagrama e produza think × this.",
    caption: "Look at the tongue. Say: think — this.",
    alt: "Diagrama da ponta da língua levemente entre os dentes da frente; think tem sopro de ar e this tem vibração da voz.",
    longDescription:
      "Passos: ponta da língua levemente entre os dentes, sem morder. Sopre o ar para think (/θ/). Mantenha a posição e ligue a voz para this (/ð/).",
    file: "th-diagrama.svg",
  }),
  ownImage({
    id: "sobrevivencia-chegada",
    surface: "sobrevivencia",
    level: "A1",
    purpose: "localizar",
    why: "A cena mostra onde pedir ajuda e qual placa seguir; sem ela, a frase fica solta, sem situação.",
    learningObjective: "Pedir ajuda e localizar transporte na chegada.",
    taskPrompt: "Identifique o balcão e a placa e pergunte onde fica o ônibus.",
    caption: "Where is the bus? Ask for help.",
    alt: "Balcão de informações em terminal, com placa indicando ônibus para o centro da cidade.",
    longDescription: "Placas da cena: INFORMATION (informações), Help desk (balcão de ajuda), BUS (ônibus) e City centre (centro da cidade).",
    file: "sobrevivencia-chegada.svg",
  }),
  ownImage({
    id: "sobrevivencia-hora-preco",
    surface: "sobrevivencia",
    level: "A1",
    purpose: "reconhecer",
    why: "Hora e preço são a informação da resposta: o aluno lê o relógio e a etiqueta em vez de traduzir palavra por palavra.",
    learningObjective: "Entender preço e horário sem traduzir palavra por palavra.",
    taskPrompt: "Leia o relógio e a etiqueta e responda que horas são e quanto custa.",
    caption: "What time is it? How much is it?",
    alt: "Relógio marcando sete horas ao lado de etiqueta de preço de doze dólares.",
    longDescription: "O relógio marca 7:00. A etiqueta mostra $12.",
    file: "sobrevivencia-hora-preco.svg",
  }),
  ownImage({
    id: "sobrevivencia-cardapio-conta",
    surface: "sobrevivencia",
    level: "A1",
    purpose: "produzir",
    why: "O cardápio com preços dá o que escolher e quanto somar; sem ele, não há pedido real para produzir.",
    learningObjective: "Pedir comida e a conta em restaurante.",
    taskPrompt: "Escolha um item, peça em inglês e depois peça a conta conferindo o total.",
    caption: "Choose one. Say: I'd like..., please. Then ask for the bill.",
    alt: "Cardápio curto com sopa, salada e café e uma conta de restaurante com o total.",
    longDescription: "Cardápio: Soup $6, Salad $8, Coffee $3. Conta: Total $17.",
    file: "sobrevivencia-cardapio-conta.svg",
  }),
  ownImage({
    id: "sobrevivencia-direcoes",
    surface: "sobrevivencia",
    level: "A1",
    purpose: "localizar",
    why: "O mapa carrega a rota; left/right/straight deixam de ser tradução e viram decisão no caminho.",
    learningObjective: "Entender e produzir left, right e straight ahead.",
    taskPrompt: "Trace a rota do START ao HOTEL e diga as direções em inglês.",
    caption: "Go straight. Turn left or right?",
    alt: "Mapa simples com ponto de partida, destino e ruas para seguir em frente e virar à esquerda.",
    longDescription: "Rota: saia do START, siga em frente (straight), vire à esquerda (turn left) e continue até o HOTEL.",
    file: "sobrevivencia-direcoes.svg",
  }),
  ownImage({
    id: "sobrevivencia-hotel",
    surface: "sobrevivencia",
    level: "A1",
    purpose: "inferir",
    why: "A recepção e o aviso do café mostram a situação de check-in e onde está o horário que a pergunta busca.",
    learningObjective: "Fazer check-in e perguntar o horário do café da manhã.",
    taskPrompt: "Identifique a recepção e o aviso e produza as duas perguntas.",
    caption: "You have a reservation. What time is breakfast?",
    alt: "Recepção de hotel com aviso do horário do café da manhã.",
    longDescription: "Aviso da cena: Breakfast 7:00–9:00 (café da manhã das sete às nove).",
    file: "sobrevivencia-hotel.svg",
  }),
  ownImage({
    id: "sobrevivencia-resgate",
    surface: "sobrevivencia",
    level: "A1",
    purpose: "lembrar",
    why: "As seis frases numeradas viram mapa de resgate: o aluno escolhe pela situação, não decora lista solta.",
    learningObjective: "Usar frases de resgate quando não entender.",
    taskPrompt: "Você não entendeu. Escolha o número da frase de que precisa e diga em inglês.",
    caption: "You don't understand. Which rescue phrase do you need?",
    alt: "Seis situações numeradas para pedir repetição, fala devagar, escrita, significado e ajuda.",
    longDescription:
      "1 I don't understand. 2 Again, please. 3 Slowly, please. 4 Write it, please. 5 What does it mean? 6 Help me, please.",
    file: "sobrevivencia-resgate.svg",
  }),
  ownImage({
    id: "a1-apresentacao",
    surface: "sessao-a1",
    level: "A1",
    purpose: "produzir",
    why: "O crachá em branco e o país destacado dão o conteúdo da apresentação; sem eles, o aluno só repete o modelo.",
    learningObjective: "Apresentar-se e perguntar nome e origem.",
    taskPrompt: "Olhe o crachá e o mapa e apresente uma pessoa em inglês.",
    caption: "What's your name? Where are you from?",
    alt: "Crachá para nome ao lado de mapa esquemático com o Brasil destacado.",
    longDescription: "Crachá: HELLO! My name is ____. I am from Brazil. O mapa destaca BRAZIL.",
    file: "a1-apresentacao.svg",
  }),
  ownImage({
    id: "a1-rotina-sequencia",
    surface: "sessao-a1",
    level: "A1",
    purpose: "ordenar",
    why: "A sequência com horários sustenta o relato da rotina em ordem; tirar os quadros tira a ordem e os horários da tarefa.",
    learningObjective: "Falar da rotina em ordem, com horários.",
    taskPrompt: "Reconte o dia na ordem dos quadros, dizendo o horário de cada ação.",
    caption: "Put the day in order. What time do you wake up?",
    alt: "Quatro quadros de rotina: acordar, tomar café, pegar ônibus e trabalhar, cada um com horário.",
    longDescription: "Ordem: Wake up 6:30, Breakfast 7:00, Bus 7:30, Work 8:00.",
    file: "a1-rotina-sequencia.svg",
  }),
  ownImage({
    id: "a1-pedido-cafe",
    surface: "sessao-a1",
    level: "A1",
    purpose: "produzir",
    why: "Três opções com preço criam escolha e pergunta de preço reais; foto genérica de café não daria o que pedir.",
    learningObjective: "Fazer pedido simples e entender preço.",
    taskPrompt: "Escolha uma opção do balcão, peça com please e pergunte o preço.",
    caption: "Can I have..., please? How much is it?",
    alt: "Balcão de café com três opções e preços visíveis.",
    longDescription: "Opções: Coffee $3, Tea $2, Cake $4.",
    file: "a1-pedido-cafe.svg",
  }),
  ownImage({
    id: "a1-direcao-rua",
    surface: "sessao-a1",
    level: "A1",
    purpose: "localizar",
    why: "A posição de cada lugar na esquina é a resposta: esquerda, frente e direita se decidem olhando, não traduzindo.",
    learningObjective: "Pedir e seguir direção curta.",
    taskPrompt: "Decida esquerda, direita ou frente para chegar à farmácia.",
    caption: "Where is the pharmacy? Turn left or right?",
    alt: "Esquina com farmácia à esquerda, banco em frente e ponto de ônibus à direita.",
    longDescription: "PHARMACY à esquerda (left), BANK em frente (straight), BUS STOP à direita (right). Você está no ponto vermelho.",
    file: "a1-direcao-rua.svg",
  }),
];

export const LEARNING_IMAGE_PILOT_SURFACES = [
  {
    id: "th",
    title: "Guia de Pronúncia do TH",
    intro: "Um diagrama para o som que o texto sozinho não mostra: onde a língua fica.",
  },
  {
    id: "sobrevivencia",
    title: "Guia de Sobrevivência em Inglês (A1)",
    intro: "Cada situação do guia com uma imagem que carrega a tarefa: localizar, ler, escolher, pedir.",
  },
  {
    id: "sessao-a1",
    title: "Sessão A1 — começar do zero",
    intro: "Apresentação, rotina, pedido e direção: a imagem dá o conteúdo, você produz a frase.",
  },
] as const;

export function pilotImagesBySurface(surface: string): LearningImage[] {
  return LEARNING_IMAGE_PILOT.filter((image) => image.surface === surface);
}
