import { MATERIAIS_VITRINE } from "@/lib/materiais-vitrine-catalogo";

/**
 * Slugs das páginas próprias da vitrine (/materiais/vitrine/[slug]),
 * derivados do catálogo único (lib/materiais-vitrine-catalogo.ts) para o
 * sitemap não importar o componente da vitrine nem duplicar a lista.
 */
export const MATERIAIS_VITRINE_SLUGS: string[] = MATERIAIS_VITRINE.map((m) => m.slug);
