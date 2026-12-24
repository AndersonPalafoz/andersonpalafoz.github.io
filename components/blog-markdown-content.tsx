"use client";

import { useMemo } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import { WordLookup } from "@/components/word-lookup";

import { headingId } from "@/lib/blog-text";

export { stripMarkdown, headingId, articleHeadings } from "@/lib/blog-text";

function renderMarkdown(source: string): string {
  const rendered = marked.parse(source, { gfm: true, breaks: true });
  const html = typeof rendered === "string" ? rendered : String(rendered);
  // Ids nos h2/h3 para o sumário e para link direto à seção.
  const withIds = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_all, level, inner) => {
    const text = inner.replace(/<[^>]+>/g, "");
    return `<h${level} id="${headingId(text)}">${inner}</h${level}>`;
  });
  return DOMPurify.sanitize(withIds, {
    USE_PROFILES: { html: true },
  });
}

/**
 * Corpo de artigo do blog com Markdown interpretado (PUB2-07).
 * Reaproveita o mesmo renderizador do preview de escrita (marked + DOMPurify),
 * sem o cromo de preview ("Rascunho não publicado", etc.).
 * Visual editorial em `.blog-article-body` (globals.css), sem prose genérico.
 */
export function BlogMarkdownContent({
  markdown,
  className,
}: {
  markdown: string;
  className?: string;
}) {
  const safeHtml = useMemo(() => renderMarkdown(markdown), [markdown]);
  return (
    <WordLookup>
      <div className={className ?? "blog-article-body"}>
        <div dangerouslySetInnerHTML={{ __html: safeHtml }} />
      </div>
    </WordLookup>
  );
}

export default BlogMarkdownContent;
