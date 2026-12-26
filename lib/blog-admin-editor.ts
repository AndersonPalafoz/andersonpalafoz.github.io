import { stripMarkdown } from "./blog-text";

export type BlogPublicationStatus = "draft" | "published" | "scheduled";
export const BLOG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyBlogTitle(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 255).replace(/-+$/g, "");
}

export function blogWordCount(content: string): number {
  const text = stripMarkdown(content);
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}
export function suggestedReadingTime(content: string): number {
  return Math.min(120, Math.max(1, Math.ceil(blogWordCount(content) / 200)));
}
export function blogExcerpt(content: string | null | undefined, max = 180): string {
  const text = stripMarkdown(content);
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}
export function firstMarkdownImage(content: string | null | undefined): { alt: string; src: string } | null {
  const match = content?.match(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)(?:\s+"[^"]*")?\)/i);
  return match ? { alt: match[1], src: match[2] } : null;
}
export function publicationStatus(published: string | Date | null | undefined, now = new Date()): BlogPublicationStatus {
  if (!published) return "draft";
  return new Date(published).getTime() > now.getTime() ? "scheduled" : "published";
}

export type BlogPayload = {
  title: string; slug: string; content: string; category: string | null;
  readingTime: number; published: Date | null | undefined;
};

export function parseBlogPayload(body: unknown, options: { publishedRequired?: boolean } = {}):
  | { ok: true; value: BlogPayload }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Dados do artigo inválidos." };
  const raw = body as Record<string, unknown>;
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const slug = typeof raw.slug === "string" ? raw.slug.trim().toLowerCase() : "";
  const content = typeof raw.content === "string" ? raw.content.trim() : "";
  const category = typeof raw.category === "string" && raw.category.trim() ? raw.category.trim() : null;
  if (!title || !slug || !content) return { ok: false, error: "Preencha título, slug e conteúdo do artigo." };
  if (title.length > 255) return { ok: false, error: "Informe um título com até 255 caracteres." };
  if (!BLOG_SLUG_PATTERN.test(slug) || slug.length > 255)
    return { ok: false, error: "Slug inválido: use letras minúsculas, números e hífens, sem acento ou espaço." };
  if (content.length > 200_000) return { ok: false, error: "Informe o conteúdo do artigo (máximo de 200 mil caracteres)." };
  if (category && category.length > 100) return { ok: false, error: "Categoria deve ter até 100 caracteres." };
  const requestedReading = Number(raw.readingTime);
  const readingTime = Number.isFinite(requestedReading) && requestedReading > 0
    ? Math.min(120, Math.max(1, Math.round(requestedReading))) : suggestedReadingTime(content);
  let published: Date | null | undefined;
  if (raw.published === null) published = null;
  else if (typeof raw.published === "string" && raw.published) {
    published = new Date(raw.published);
    if (Number.isNaN(published.getTime())) return { ok: false, error: "Data de publicação inválida." };
  } else if (options.publishedRequired) return { ok: false, error: "Informe a data de publicação ou salve como rascunho." };
  return { ok: true, value: { title, slug, content, category, readingTime, published } };
}
