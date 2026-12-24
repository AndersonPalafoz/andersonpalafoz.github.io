import { Marked } from "marked";
import { headingId } from "@/lib/blog-text";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(href: string): string | null {
  const value = href.trim();
  if (!value) return null;
  if (value.startsWith("/") || value.startsWith("#")) return value;
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol)
      ? value
      : null;
  } catch {
    return null;
  }
}

const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    // HTML cru do Markdown nunca vira DOM no servidor: aparece como texto.
    // Isso dispensa jsdom/isomorphic-dompurify, que quebrava em produção
    // (ERR_REQUIRE_ESM), sem abrir XSS pelo corpo do artigo.
    html({ text }) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      const safe = safeHref(href);
      if (!safe) return text;
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
      const external = /^https?:\/\//i.test(safe)
        ? ' target="_blank" rel="noopener noreferrer"'
        : "";
      return `<a href="${escapeHtml(safe)}"${titleAttr}${external}>${text}</a>`;
    },
    image({ href, title, text }) {
      const safe = safeHref(href);
      if (!safe || safe.startsWith("mailto:") || safe.startsWith("tel:")) {
        return escapeHtml(text);
      }
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
      return `<img src="${escapeHtml(safe)}" alt="${escapeHtml(text)}"${titleAttr} loading="lazy">`;
    },
  },
});

export function renderBlogMarkdownOnServer(source: string): string {
  const rendered = marked.parse(source);
  const html = typeof rendered === "string" ? rendered : String(rendered);
  return html.replace(
    /<h([23])>([\s\S]*?)<\/h\1>/g,
    (_all, level, inner) => {
      const text = inner.replace(/<[^>]+>/g, "");
      return `<h${level} id="${headingId(text)}">${inner}</h${level}>`;
    },
  );
}
