/**
 * Nível CEFR do artigo do blog, sem migração (Fase 3).
 *
 * A tabela `articles` não tem coluna de nível. Convenção sem migração:
 * marcador invisível na primeira linha do conteúdo —
 * `<!-- nivel: A2 -->` ou faixa `<!-- nivel: A1-A2 -->` — ou o campo
 * `level` do artigo estático. Sem marcador, o artigo fica "sem nível"
 * (não inventamos nível). Quando houver migração própria, o marcador
 * vira a fonte de importação da coluna.
 */

export const BLOG_LEVELS = ["A1", "A2", "B1", "B2"] as const;
export type BlogLevel = (typeof BLOG_LEVELS)[number];

const MARKER = /<!--\s*nivel:\s*([A-C][12](?:\s*[-–]\s*[A-C][12])?)\s*-->/i;

export function parseBlogLevel(
  content: string | null | undefined,
  explicit?: string | null,
): string | null {
  const raw = explicit?.trim() || content?.match(MARKER)?.[1]?.trim() || "";
  if (!raw) return null;
  const normalized = raw.toUpperCase().replace(/\s+/g, "").replace("–", "-");
  return /^[A-C][12](-[A-C][12])?$/.test(normalized) ? normalized : null;
}

/** Artigo "A1-A2" aparece nos filtros A1 e A2. */
export function blogLevelMatches(level: string | null | undefined, filter: string): boolean {
  if (filter === "Todos") return true;
  if (!level) return false;
  const parts = level.split("-");
  if (parts.length === 1) return parts[0] === filter;
  const order = ["A1", "A2", "B1", "B2", "C1", "C2"];
  const [from, to] = parts.map((part) => order.indexOf(part));
  const target = order.indexOf(filter);
  return from >= 0 && to >= from && target >= from && target <= to;
}

/** Remove o marcador do texto exibido/resumo. */
export function stripBlogLevelMarker(content: string): string {
  return content.replace(MARKER, "").trimStart();
}
