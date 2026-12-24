import { renderBlogMarkdownOnServer } from "@/lib/blog-markdown-server";

export { articleHeadings, headingId } from "@/lib/blog-text";

/**
 * Corpo do artigo renderizado no servidor: o texto já vem no HTML da
 * primeira pintura (leitura direta e SEO), sem esperar fetch no cliente.
 * Mesmo render do BlogMarkdownContent (marked + ids + sanitização),
 * sem jsdom: HTML cru escapado e hrefs validados no renderizador. A palavra
 * clicável continua por cima, via <WordLookup> na página.
 */
export function BlogArticleBody({
  markdown,
  className,
}: {
  markdown: string;
  className?: string;
}) {
  const safeHtml = renderBlogMarkdownOnServer(markdown);
  return (
    <div className={className ?? "blog-article-body"}>
      <div dangerouslySetInnerHTML={{ __html: safeHtml }} />
    </div>
  );
}

export default BlogArticleBody;
