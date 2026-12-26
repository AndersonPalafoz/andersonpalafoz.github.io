import { MATERIAL_COVER_URLS } from "@/lib/material-covers";

/**
 * Catálogo da vitrine pública de Materiais — fonte única de apresentação
 * (capa, páginas, uso, slug) e fallback honesto enquanto o seed
 * (scripts/seed-materiais-vitrine.mts) não importa os itens para a tabela
 * `materials`.
 *
 * Depois do seed, o banco manda nos campos editáveis (título-identidade,
 * categoria, nível, descrição, preço, arquivo do gratuito e visibilidade):
 * `mesclarCatalogoComBanco` sobrepõe a linha do banco ao item do catálogo e
 * item despublicado/na lixeira some da vitrine. Sem linha no banco, o item
 * continua publicado pelo catálogo — nada some por falta de seed.
 *
 * Identidade catálogo↔banco é o título exato (a tabela não tem slug).
 * Renomear o material no gerenciador quebra o vínculo: o item volta ao
 * fallback do catálogo e a linha renomeada aparece na biblioteca. Uma coluna
 * `slug` futura resolve isso; não foi criada para não exigir migração em
 * produção nesta entrega.
 *
 * Pago nunca tem `href` nem `fileUrl` no banco: o PDF pago não é servido
 * por esta fonte (entrega segue pelo WhatsApp/e-mail, como publicado) e
 * gabarito/material do professor nunca entra aqui.
 */
export type MaterialVitrineItem = {
  titulo: string;
  /** Categoria da vitrine (filtro de /materiais); não muda conteúdo nem preço. */
  categoria: string;
  nivel: string;
  paginas: number;
  descricao: string;
  capa: string;
  preco: string | null;
  /** Só materiais gratuitos têm href direto (download). Pagos: pedido pelo WhatsApp. */
  href?: string;
  uso: string;
  /** Slug da página própria em /materiais/vitrine/[slug] (B10). */
  slug: string;
  /** Tamanho real do PDF gratuito, para quem baixa em dados móveis (B9). */
  tamanhoArquivo?: string;
  /** De onde vieram os campos editáveis nesta exibição. */
  fonte?: "banco" | "catalogo";
  /** ID da linha em `materials`, quando o item já está no banco. */
  materialId?: number | null;
};

export const MATERIAIS_VITRINE: MaterialVitrineItem[] = [
  {
    titulo: "Guia de Sobrevivência em Inglês",
    categoria: "Guias práticos",
    nivel: "A1",
    paginas: 12,
    descricao: "Do aeroporto de Salvador ao restaurante lá fora: frases com tradução e pronúncia, cena real de chegada e 6 frases de resgate para nunca travar.",
    capa: MATERIAL_COVER_URLS.guiaSobrevivencia,
    preco: null as string | null,
    href: "/materiais/guia-de-sobrevivencia-em-ingles-a1.pdf",
    slug: "guia-de-sobrevivencia-em-ingles",
    tamanhoArquivo: "~491 KB",
    uso: "Para quem vai viajar e quer se virar no aeroporto, hotel e restaurante.",
  },
  {
    titulo: "50 Frases para o Dia a Dia",
    categoria: "Guias práticos",
    nivel: "A1–A2",
    paginas: 9,
    descricao: "As frases do seu dia — ônibus na Paralela, café da manhã, trabalho — numeradas por situação, com moldes para criar centenas de outras.",
    capa: MATERIAL_COVER_URLS.frasesDiaADia,
    preco: null,
    href: "/materiais/50-frases-para-o-dia-a-dia-a1-a2.pdf",
    slug: "50-frases-para-o-dia-a-dia",
    tamanhoArquivo: "~449 KB",
    uso: "Para começar a falar da rotina sem decorar regra solta.",
  },
  {
    titulo: "Workbook Present Simple e Rotina",
    categoria: "Workbooks",
    nivel: "A1–A2",
    paginas: 12,
    descricao: "Sua rotina de verdade em inglês: 60+ exercícios com gabarito, leitura de um dia em Salvador e os erros que mais entregam o brasileiro.",
    capa: MATERIAL_COVER_URLS.workbookPresentSimple,
    preco: "R$ 19,90",
    slug: "workbook-present-simple",
    uso: "Para A1–A2 que trava na rotina e no presente simples.",
  },
  {
    titulo: "Inglês para Entrevistas de Emprego",
    categoria: "Carreira e trabalho",
    nivel: "A2–B1",
    paginas: 12,
    descricao: "Apresentação de 60 segundos, método STAR com exemplos concretos e simulação completa para você treinar em voz alta por 7 dias.",
    capa: MATERIAL_COVER_URLS.entrevistas,
    preco: "R$ 29,90",
    slug: "entrevistas",
    uso: "Para quem tem entrevista em inglês e precisa treinar em voz alta.",
  },
  {
    titulo: "Inglês no trabalho: mensagens e e-mails curtos",
    categoria: "Carreira e trabalho",
    nivel: "A2",
    paginas: 4,
    descricao: "Saudação, pedido educado, e-mail curto completo e respostas de WhatsApp de trabalho — modelos prontos com tradução e pronúncia.",
    capa: MATERIAL_COVER_URLS.trabalhoMensagens,
    preco: null,
    href: "/materiais/ingles-no-trabalho-mensagens-emails-a2.pdf",
    slug: "ingles-no-trabalho-mensagens-e-emails",
    tamanhoArquivo: "~1,1 MB",
    uso: "Para responder mensagens e e-mails de trabalho sem travar.",
  },
  {
    titulo: "Workbook Past Simple: conte sua história em inglês",
    categoria: "Workbooks",
    nivel: "A1–A2",
    paginas: 12,
    descricao: "Teoria curta do passado, 20 verbos essenciais, exercícios com gabarito, leitura de um dia em Salvador e produção guiada da sua história.",
    capa: MATERIAL_COVER_URLS.workbookPastSimple,
    preco: "R$ 24,90",
    slug: "workbook-past-simple",
    uso: "Para contar o que aconteceu e sair do presente o tempo todo.",
  },
  {
    titulo: "Guia de Pronúncia do TH",
    categoria: "Guias práticos",
    nivel: "A1–B2",
    paginas: 6,
    descricao: "O som do TH sem mistério: posição da língua, pares que confundem e treino guiado para think, this e thank you saírem naturais.",
    capa: MATERIAL_COVER_URLS.guiaPronunciaTh,
    preco: null,
    href: "/materiais/guia-pronuncia-th-a1-b2.pdf",
    slug: "guia-de-pronuncia-do-th",
    tamanhoArquivo: "~438 KB",
    uso: "Para destravar o som que mais entrega o brasileiro falando inglês.",
  },
  {
    titulo: "Tempos Verbais: Passado",
    categoria: "Guias de gramática",
    nivel: "A2–B1",
    paginas: 6,
    descricao: "Past simple, past continuous e present perfect lado a lado, com linha do tempo, exemplos reais e exercícios para contar o que aconteceu.",
    capa: MATERIAL_COVER_URLS.guiaTemposPassado,
    preco: null,
    href: "/materiais/guia-tempos-verbais-passado-a2-b1.pdf",
    slug: "guia-tempos-verbais-passado",
    tamanhoArquivo: "~463 KB",
    uso: "Para parar de misturar os passados e contar histórias com segurança.",
  },
  {
    titulo: "Verbos Modais",
    categoria: "Guias de gramática",
    nivel: "B1–B2",
    paginas: 5,
    descricao: "Can, could, must, should e might com o sentido real de cada um, diferenças que importam e frases prontas para trabalho e viagem.",
    capa: MATERIAL_COVER_URLS.guiaVerbosModais,
    preco: null,
    href: "/materiais/guia-verbos-modais-b1-b2.pdf",
    slug: "guia-verbos-modais",
    tamanhoArquivo: "~459 KB",
    uso: "Para pedir, obrigar, aconselhar e supor sem soar traduzido.",
  },
  {
    titulo: "Sintaxe Avançada e Subjuntivo",
    categoria: "Guias de gramática",
    nivel: "C1–C2",
    paginas: 6,
    descricao: "Estruturas avançadas e subjuntivo em inglês para quem já domina o básico e quer precisão em texto formal, prova e trabalho.",
    capa: MATERIAL_COVER_URLS.guiaSintaxeAvancada,
    preco: null,
    href: "/materiais/guia-sintaxe-avancada-subjuntivo-c1-c2.pdf",
    slug: "guia-sintaxe-avancada-e-subjuntivo",
    tamanhoArquivo: "~463 KB",
    uso: "Para avançado que quer escrever e falar com precisão fina.",
  },
];

export const TOTAL_MATERIAIS_VITRINE = MATERIAIS_VITRINE.length;

/** Títulos-identidade do catálogo (vínculo com a tabela `materials`). */
export const TITULOS_MATERIAIS_VITRINE: string[] = MATERIAIS_VITRINE.map((m) => m.titulo);

/** Categorias dos itens exibidos, na ordem em que aparecem nos cartões. */
export function categoriasMateriaisVitrine(items: MaterialVitrineItem[] = MATERIAIS_VITRINE): string[] {
  return Array.from(new Set(items.map((m) => m.categoria)));
}

/** Níveis individuais cobertos (expande faixas como "A1–A2"). */
export function niveisMateriaisVitrine(items: MaterialVitrineItem[] = MATERIAIS_VITRINE): string[] {
  return Array.from(
    new Set(items.flatMap((m) => m.nivel.split(/[–-]/).map((n) => n.trim()))),
  ).sort();
}

export const CATEGORIAS_MATERIAIS_VITRINE: string[] = categoriasMateriaisVitrine();
export const NIVEIS_MATERIAIS_VITRINE: string[] = niveisMateriaisVitrine();

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/**
 * A vitrine participa da busca/filtros da página de Materiais (B2): busca
 * por título/categoria/descrição/uso/nível (sem acento) e filtro por nível
 * (faixa "A1–A2" casa com A1 e com A2) e por categoria própria da vitrine.
 * Busca com várias palavras é E (todas precisam aparecer), nunca OU:
 * "verbos modais" não traz o Workbook Past Simple só por citar "verbos".
 */
export function filtrarMateriaisVitrine(
  filtros: { search?: string; level?: string; category?: string },
  items: MaterialVitrineItem[] = MATERIAIS_VITRINE,
): MaterialVitrineItem[] {
  const palavras = normalizar(filtros.search || "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return items.filter((m) => {
    if (filtros.category && filtros.category !== "all" && m.categoria !== filtros.category) return false;
    if (filtros.level && filtros.level !== "all") {
      const niveis = m.nivel.split(/[–-]/).map((n) => n.trim());
      if (!niveis.includes(filtros.level)) return false;
    }
    if (palavras.length > 0) {
      const alvo = normalizar(`${m.titulo} ${m.categoria} ${m.descricao} ${m.uso} ${m.nivel} pdf`);
      if (!palavras.every((palavra) => alvo.includes(palavra))) return false;
    }
    return true;
  });
}

/** Linha de `materials` como a vitrine a consome (projeção pública mínima). */
export type LinhaBancoVitrine = {
  id?: number | null;
  title: string;
  description?: string | null;
  category?: string | null;
  level?: string | null;
  fileUrl?: string | null;
  price?: string | number | null;
  isPublic?: boolean | null;
  audience?: string | null;
  kind?: string | null;
  deletedAt?: Date | string | null;
  /** Marcado pela API quando a linha existe mas não pode ser exibida. */
  oculta?: boolean;
};

const KINDS_SO_PROFESSOR = new Set(["gabarito", "rubrica", "slides_professor"]);

/** "R$ 19,90" -> "19.90" (numeric do banco); gratuito -> "0". */
export function precoVitrineParaBanco(preco: string | null): string {
  if (!preco) return "0";
  const valor = Number(preco.replace(/[^\d,.-]/g, "").replace(".", "").replace(",", "."));
  return Number.isFinite(valor) && valor > 0 ? valor.toFixed(2) : "0";
}

/** "19.90" -> "R$ 19,90"; zero/nulo -> null (gratuito). */
export function precoBancoParaVitrine(price: string | number | null | undefined): string | null {
  const valor = Number(price ?? 0);
  if (!Number.isFinite(valor) || valor <= 0) return null;
  return `R$ ${valor.toFixed(2).replace(".", ",")}`;
}

/**
 * Fonte única com fallback honesto: item com linha pública no banco exibe
 * os campos do banco; item despublicado, na lixeira ou marcado como
 * material do professor some da vitrine (o banco manda); item ainda sem
 * linha continua pelo catálogo. Pago nunca ganha href, mesmo que a linha
 * tenha fileUrl — o arquivo pago não vaza por aqui.
 */
export function mesclarCatalogoComBanco(linhas: LinhaBancoVitrine[] = []): MaterialVitrineItem[] {
  const porTitulo = new Map(linhas.map((linha) => [linha.title, linha]));
  const items: MaterialVitrineItem[] = [];
  for (const item of MATERIAIS_VITRINE) {
    const linha = porTitulo.get(item.titulo);
    if (!linha) {
      items.push({ ...item, fonte: "catalogo", materialId: null });
      continue;
    }
    if (
      linha.oculta ||
      linha.deletedAt ||
      linha.isPublic === false ||
      linha.audience === "professor" ||
      (linha.kind ? KINDS_SO_PROFESSOR.has(linha.kind) : false)
    ) {
      continue;
    }
    const preco = precoBancoParaVitrine(linha.price);
    items.push({
      ...item,
      categoria: linha.category?.trim() || item.categoria,
      nivel: linha.level?.trim() || item.nivel,
      descricao: linha.description?.trim() || item.descricao,
      preco,
      href: preco ? undefined : linha.fileUrl?.trim() || item.href,
      fonte: "banco",
      materialId: linha.id ?? null,
    });
  }
  return items;
}

/**
 * Valores da linha de `materials` para o seed idempotente. Pago entra sem
 * arquivo e não-baixável (entrega continua pelo WhatsApp/e-mail; checkout
 * avulso recusa material sem arquivo). Gratuito aponta para o PDF público
 * já publicado. `instructorId` é obrigatório para o professor enxergar os
 * itens na biblioteca dele (escopo por autoria).
 */
export function linhaSeedDoItem(item: MaterialVitrineItem, instructorId: number) {
  const pago = Boolean(item.preco);
  return {
    title: item.titulo,
    description: item.descricao,
    category: item.categoria,
    level: item.nivel,
    fileUrl: pago ? null : item.href ?? null,
    isPublic: true,
    instructorId,
    audience: "aluno",
    kind: item.categoria === "Workbooks" ? "worksheet" : "referencia",
    phase: "referencia",
    downloadable: !pago,
    price: precoVitrineParaBanco(item.preco),
  };
}
