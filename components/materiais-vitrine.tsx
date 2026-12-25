import Image from "next/image";
import Link from "next/link";
import { Download, MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/contact";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import { MATERIAL_COVER_URLS } from "@/lib/material-covers";
import { PAYMENT_LINK_NOTA } from "@/lib/payment-links-vitrine";
import { SuperAdminMaterialPreviewButton } from "@/components/superadmin-material-preview-button";

type MaterialDestaque = {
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
};

export const MATERIAIS_VITRINE: MaterialDestaque[] = [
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

/** Categorias reais da vitrine, na ordem em que aparecem nos cartões. */
export const CATEGORIAS_MATERIAIS_VITRINE: string[] = Array.from(
  new Set(MATERIAIS_VITRINE.map((m) => m.categoria)),
);

/** Níveis individuais cobertos pela vitrine (expande faixas como "A1–A2"). */
export const NIVEIS_MATERIAIS_VITRINE: string[] = Array.from(
  new Set(MATERIAIS_VITRINE.flatMap((m) => m.nivel.split(/[–-]/).map((n) => n.trim()))),
).sort();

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
export function filtrarMateriaisVitrine(filtros: {
  search?: string;
  level?: string;
  category?: string;
}): MaterialDestaque[] {
  const palavras = normalizar(filtros.search || "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return MATERIAIS_VITRINE.filter((m) => {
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

export function MateriaisVitrine({ items = MATERIAIS_VITRINE }: { items?: MaterialDestaque[] } = {}) {
  return (
    <section className="py-16 px-4 md:px-8 lg:px-16">
      <div className="max-w-7xl mx-auto w-full">
        <h2 className="text-3xl font-bold text-[#0B1F3A] dark:text-foreground">Materiais em destaque</h2>
        <p className="mt-2 max-w-3xl text-base leading-7 text-muted-foreground dark:text-muted-foreground">
          Material que eu mesmo escrevo para os meus alunos, incluindo os guias de gramática em PDF. Use o filtro de categoria acima para ver só guias de gramática, workbooks, guias práticos ou carreira e trabalho. Os gratuitos você baixa agora, inteiros e sem cadastro. Nos pagos, o preço está no cartão: me chama no WhatsApp para comprar que eu te passo o link de pagamento e envio o PDF para o seu e-mail após a confirmação. Quer amostra ou combo? Também é por lá.
        </p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => (
            <article key={m.titulo} className="surface-card flex flex-col overflow-hidden">
              <Image src={m.capa} alt={`Capa de ${m.titulo}`} width={1200} height={400} sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px" className="aspect-[3/1] w-full object-cover" loading="lazy" />
              <div className="flex flex-1 flex-col p-6">
              <span className="text-base font-bold uppercase text-primary">
                {m.categoria} · {m.nivel} · {m.paginas} páginas · PDF{m.tamanhoArquivo ? ` · ${m.tamanhoArquivo}` : ""}
              </span>
              <h3 className="mt-2 break-words text-lg font-bold leading-snug"><Link href={`/materiais/vitrine/${m.slug}`} className="inline-flex min-h-11 items-center hover:text-primary hover:underline dark:hover:text-brand-300">{m.titulo}</Link></h3>
              <p className="mt-2 text-base leading-7 text-muted-foreground dark:text-muted-foreground">{m.descricao}</p>
              <p className="mt-2 flex-1 text-base font-semibold text-foreground">{m.uso}</p>
              <p className="mt-4 text-xl font-bold text-[#0B1F3A] dark:text-foreground">{m.preco ?? "Gratuito"}</p>
              {m.preco ? (
                <TrackedWhatsAppLink
                  placement="materiais-vitrine"
                  action="comprar"
                  href={buildWhatsAppUrl(`Olá, Anderson!\n\nQuero comprar "${m.titulo}" (${m.preco}). Pode me passar o link de pagamento?`)}
                  className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-2.5 text-base font-semibold text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
                >
                  <MessageCircle size={16} aria-hidden="true" /> Pedir pelo WhatsApp
                </TrackedWhatsAppLink>
              ) : (
                <a
                  href={m.href}
                  download
                  aria-label={`Baixar grátis: ${m.titulo} (PDF${m.tamanhoArquivo ? `, ${m.tamanhoArquivo}` : ""})`}
                  className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-2.5 text-base font-semibold text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
                >
                  <Download size={16} aria-hidden="true" /> Baixar grátis{m.tamanhoArquivo ? ` (${m.tamanhoArquivo})` : ""}
                </a>
              )}
              {m.preco ? <p className="mt-2 text-base leading-6 text-muted-foreground dark:text-muted-foreground">{PAYMENT_LINK_NOTA}</p> : null}
              {m.preco && m.slug ? <SuperAdminMaterialPreviewButton slug={m.slug} /> : null}
              {m.preco ? (
                <TrackedWhatsAppLink placement="materiais-vitrine" action="amostra" href={buildWhatsAppUrl(`Olá, Anderson!\n\nQuero ver uma amostra de "${m.titulo}" e saber se há combo dos workbooks.`)} className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#0B1F3A]/30 px-5 py-2.5 text-base font-semibold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A] focus-visible:ring-offset-2 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground"><MessageCircle size={16} aria-hidden="true" /> Pedir amostra ou combo</TrackedWhatsAppLink>
              ) : (
                <TrackedWhatsAppLink placement="materiais-vitrine" action="proximos-materiais" href={buildWhatsAppUrl(`Olá, Anderson!\n\nBaixei "${m.titulo}" e quero receber dicas e próximos materiais.`)} className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#0B1F3A]/30 px-5 py-2.5 text-base font-semibold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A] focus-visible:ring-offset-2 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground"><MessageCircle size={16} aria-hidden="true" /> Receber próximos materiais</TrackedWhatsAppLink>
              )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
