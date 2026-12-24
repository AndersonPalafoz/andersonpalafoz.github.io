import DOMPurify from "isomorphic-dompurify";
import { marked } from "marked";
import { headingId } from "@/lib/blog-text";

export { articleHeadings, headingId } from "@/lib/blog-text";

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
 * Corpo do artigo renderizado no servidor: o texto já vem no HTML da
 * primeira pintura (leitura direta e SEO), sem esperar fetch no cliente.
 * Mesmo render do BlogMarkdownContent (marked + ids + sanitização),
 * com isomorphic-dompurify por rodar fora do navegador. A palavra
 * clicável continua por cima, via <WordLookup> na página.
 */
export function BlogArticleBody({
  markdown,
  className,
}: {
  markdown: string;
  className?: string;
}) {
  const safeHtml = renderMarkdown(markdown);
  return (
    <div className={className ?? "blog-article-body"}>
      <div dangerouslySetInnerHTML={{ __html: safeHtml }} />
    </div>
  );
}

export default BlogArticleBody;
