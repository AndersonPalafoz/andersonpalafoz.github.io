"use client";

import { useMemo } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";

export { stripMarkdown } from "@/lib/blog-text";

function renderMarkdown(source: string): string {
  const rendered = marked.parse(source, { gfm: true, breaks: true });
  return DOMPurify.sanitize(typeof rendered === "string" ? rendered : String(rendered), {
    USE_PROFILES: { html: true },
  });
}

/**
 * Corpo de artigo do blog com Markdown interpretado (PUB2-07).
 * Reaproveita o mesmo renderizador do preview de escrita (marked + DOMPurify),
 * sem o cromo de preview ("Rascunho não publicado", etc.).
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
    <div
      className={
        className ??
        "prose prose-stone max-w-none text-lg leading-relaxed text-muted-foreground dark:prose-invert dark:text-muted-foreground prose-headings:text-foreground prose-a:text-primary prose-blockquote:border-primary/40"
      }
    >
      <div dangerouslySetInnerHTML={{ __html: safeHtml }} />
    </div>
  );
}

export default BlogMarkdownContent;
