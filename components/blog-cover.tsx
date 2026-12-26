/**
 * Capa editorial do blog — tipográfica, gerada do próprio artigo.
 *
 * O blog não tem campo de imagem/capa no banco; em vez de foto genérica de
 * banco de imagem ou ilustração com cara de IA, a capa é composta com a
 * marca (azul-marinho #0B1F3A, vermelho #B5121B, Arial bold italic), o
 * balão de fala da logo e palavras reais do artigo/categoria. Artigo
 * conhecido ganha motivo curado (ex.: os verbos do Past simple); qualquer
 * outro cai numa variante determinística pelo slug — mesma capa sempre,
 * sem aleatoriedade a cada visita.
 */

type CoverMotif = {
  /** Linha grande da capa (palavra/frase do próprio artigo). */
  headline: string;
  /** Linha de apoio curta, também do artigo. */
  support: string;
};

const CURATED_MOTIFS: Record<string, CoverMotif> = {
  "past-simple-conte-sua-historia": {
    headline: "Yesterday I…",
    support: "went · saw · ate · bought · took",
  },
  "classroom-commands-comandos-sala-de-aula-ingles": {
    headline: "Open your book.",
    support: "Listen · Repeat · Work in pairs",
  },
};

const VARIANTS = [
  { bg: "#0B1F3A", fg: "#FFFFFF", accent: "#FCA5A5", chip: "#B5121B" },
  { bg: "#B5121B", fg: "#FFFFFF", accent: "#FFFFFF", chip: "#0B1F3A" },
  { bg: "#F4F6FA", fg: "#0B1F3A", accent: "#B5121B", chip: "#0B1F3A" },
  { bg: "#12325E", fg: "#FFFFFF", accent: "#FCA5A5", chip: "#B5121B" },
] as const;

function hashSlug(slug: string): number {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/** Primeiras palavras significativas do título, para a capa de reserva. */
function titleHeadline(title: string): string {
  const words = title.replace(/[:—–-].*$/, "").trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 3).join(" ") || title;
}

export function BlogCover({
  slug,
  title,
  category,
  size = "card",
  className = "",
}: {
  slug: string;
  title: string;
  category?: string | null;
  size?: "card" | "featured" | "hero";
  className?: string;
}) {
  const motif = CURATED_MOTIFS[slug];
  const variant = motif ? VARIANTS[0] : VARIANTS[hashSlug(slug) % VARIANTS.length];
  const headline = motif?.headline ?? titleHeadline(title);
  const support = motif?.support ?? (category || "Anderson Palafoz");
  const headlineClass =
    size === "hero"
      ? "text-5xl sm:text-6xl lg:text-7xl"
      : size === "featured"
        ? "text-4xl sm:text-5xl"
        : "text-3xl";
  const supportClass = size === "card" ? "text-base" : "text-lg sm:text-xl";

  return (
    <div
      aria-hidden="true"
      className={`relative isolate flex aspect-[16/10] w-full flex-col justify-between overflow-hidden ring-1 ring-inset ring-[#0B1F3A]/15 dark:ring-white/20 ${className}`}
      style={{ backgroundColor: variant.bg, color: variant.fg }}
    >
      {/* Régua dupla da marca + balão de fala da logo, em CSS puro. */}
      <div className="absolute inset-x-0 top-0 h-2" style={{ backgroundColor: variant.chip }} />
      <div
        className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-15"
        style={{ backgroundColor: variant.accent }}
      />
      <div
        className="absolute bottom-6 right-6 hidden h-16 w-24 rounded-[2rem] border-4 opacity-70 sm:block"
        style={{ borderColor: variant.accent }}
      >
        <span
          className="absolute -bottom-3 left-6 h-4 w-4 rotate-45 border-b-4 border-r-4"
          style={{ borderColor: variant.accent, backgroundColor: variant.bg }}
        />
      </div>

      <div className="relative flex items-center justify-between gap-3 px-5 pt-6 sm:px-7">
        <span
          className="inline-flex min-h-8 items-center whitespace-nowrap px-3 py-1 text-base font-black uppercase tracking-[0.08em] text-white"
          style={{ backgroundColor: variant.chip }}
        >
          {category || "Blog"}
        </span>
        <span className="whitespace-nowrap text-base font-black uppercase tracking-[0.14em] opacity-80">
          Caderno AP
        </span>
      </div>

      <div className="relative px-5 pb-6 sm:px-7 sm:pb-7">
        <p className={`${headlineClass} font-black italic leading-[0.95] tracking-tight`} style={{ color: variant.fg }}>
          {headline}
        </p>
        <p className={`${supportClass} mt-3 font-bold`} style={{ color: variant.accent }}>
          {support}
        </p>
      </div>
    </div>
  );
}
