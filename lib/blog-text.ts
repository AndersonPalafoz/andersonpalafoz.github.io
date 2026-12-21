/** Converte Markdown em texto puro para excerto/busca (sem marcação visível). */
export function stripMarkdown(source: string | null | undefined): string {
  if (!source) return "";
  return source
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, "$1")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Índice leve de busca: palavras únicas normalizadas, sem o texto inteiro. */
export function buildSearchIndex(content: string | null | undefined): string {
  const normalized = stripMarkdown(content)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
  const tokens = normalized.match(/[a-z0-9]{3,}/g) ?? [];
  return Array.from(new Set(tokens)).join(" ");
}

export function summarizeArticle(content: string | null | undefined) {
  const text = stripMarkdown(content);
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  return {
    excerpt: text.slice(0, 280),
    readingTime: Math.max(1, Math.ceil(words / 200)),
    searchIndex: buildSearchIndex(content),
  };
}
