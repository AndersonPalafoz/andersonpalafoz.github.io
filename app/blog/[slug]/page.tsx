import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, ListOrdered } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BlogArticleBody } from "@/components/blog-article-body";
import dynamic from "next/dynamic";

// Comentários/progresso: ilha abaixo da dobra, fora do bundle inicial (B8).
const BlogArticleComments = dynamic(() => import("@/components/blog-article-comments").then((m) => m.BlogArticleComments));
import { BlogCover } from "@/components/blog-cover";
import { WordLookup } from "@/components/word-lookup";
import { articleHeadings } from "@/lib/blog-text";
import { STATIC_ARTICLES } from "@/lib/blog-static-post";
import { getPublicArticleBySlug } from "@/lib/public-content";

// Artigo direto no servidor: corpo no HTML da primeira pintura (leitura
// e SEO), revalidado a cada 5 minutos. Comentários seguem na ilha
// cliente, que busca só a rota de comentários.
export const revalidate = 300;

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { article } = await getPublicArticleBySlug(slug);
  if (!article?.published) notFound();

  const content = article.content ?? "";
  const level = (article as { level?: string | null }).level ?? null;
  // Artigo estático publicado por código não tem linha no banco para a
  // FK de article_comments: a rota de comentários responderia 409.
  const acceptsComments = !STATIC_ARTICLES.some((item) => item.id === article.id);

  const publishedDate = new Date(article.published).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const headings = articleHeadings(content);

  return (
    <div className="min-h-screen bg-white text-foreground dark:bg-background">
      <div className="mx-auto w-full max-w-7xl px-4 pt-8 md:px-8 lg:px-16">
        <Breadcrumbs
          items={[
            { label: "Blog", href: "/blog" },
            { label: article.title, href: `/blog/${article.slug}` },
          ]}
        />
      </div>

      {/* Capa editorial do artigo: mesma capa tipográfica da listagem. */}
      <header className="mx-auto w-full max-w-7xl px-4 pt-6 md:px-8 lg:px-16">
        <div className="grid overflow-hidden border-2 border-[#0B1F3A] bg-white shadow-[8px_8px_0_rgba(181,18,27,0.22)] dark:border-white/50 dark:bg-card lg:grid-cols-2">
          <BlogCover slug={article.slug} title={article.title} category={article.category} size="hero" className="min-h-72 lg:aspect-auto lg:min-h-full" />
          <div className="flex flex-col justify-center gap-5 p-6 sm:p-10">
            <p className="flex flex-wrap items-center gap-3 text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
              <span>{article.category || "Blog"}</span>
              {level && <span className="rounded-full border-2 border-current px-2.5 py-0.5">Nível {String(level).replace("-", "–")}</span>}
              <span aria-hidden="true">/</span>
              <span className="text-muted-foreground">Anderson Palafoz</span>
            </p>
            <h1 className="text-4xl font-black leading-[1.02] text-[#0B1F3A] dark:text-white sm:text-5xl">
              {article.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t-4 border-double border-[#0B1F3A]/50 pt-5 text-base font-bold text-muted-foreground dark:border-white/40">
              <span className="inline-flex items-center gap-2">
                <Calendar size={17} className="text-primary dark:text-brand-300" aria-hidden="true" />
                {publishedDate}
              </span>
              {article.readingTime && (
                <span className="inline-flex items-center gap-2">
                  <Clock size={17} className="text-primary dark:text-brand-300" aria-hidden="true" />
                  {article.readingTime} min de leitura
                </span>
              )}
              {/* Média de avaliações fica só na seção de comentários (ilha
                  cliente): no servidor não inventamos número nem "sem
                  avaliações" sem ter consultado os comentários. */}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-12 md:px-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:px-16">
        {headings.length > 1 && (
          <nav aria-label="Sumário do artigo" className="lg:sticky lg:top-24 lg:self-start">
            <div className="border-2 border-[#0B1F3A] bg-[#F4F6FA] p-5 shadow-[6px_6px_0_rgba(11,31,58,0.16)] dark:border-white/45 dark:bg-card">
              <p className="flex items-center gap-2 text-base font-black uppercase tracking-[0.14em] text-primary dark:text-brand-300">
                <ListOrdered size={18} aria-hidden="true" /> Neste artigo
              </p>
              <ol className="mt-4 space-y-1">
                {headings.map((heading, index) => (
                  <li key={heading.id}>
                    <a
                      href={`#${heading.id}`}
                      className="flex min-h-11 items-start gap-3 px-2 py-2 text-base font-bold leading-6 text-[#0B1F3A] underline-offset-4 hover:text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-white dark:hover:text-brand-300"
                    >
                      <span className="font-black text-primary dark:text-brand-300">{String(index + 1).padStart(2, "0")}</span>
                      <span>{heading.label}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>
        )}

        <article className="min-w-0 max-w-3xl">
          <WordLookup>
            <BlogArticleBody markdown={content} className="blog-article-body mb-12" />
          </WordLookup>

          {/* Assinatura do professor + próximos passos já existentes no site. */}
          <footer className="border-y-4 border-double border-[#0B1F3A] py-7 dark:border-white/60">
            <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
              Escrito por
            </p>
            <p className="mt-2 text-2xl font-black italic text-[#0B1F3A] dark:text-white">Anderson Palafoz</p>
            <p className="mt-2 max-w-2xl text-base leading-7 text-muted-foreground">
              Professor de inglês licenciado pela UFBA. Quer treinar falando, com correção na hora?
              Agende a experimental gratuita de cerca de 30 minutos — sem compromisso de fechar pacote.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/contato#experimental" className="btn-primary inline-flex min-h-12 items-center justify-center px-6 text-base">
                Agendar experimental
              </Link>
              <Link href="/materiais" className="btn-secondary inline-flex min-h-12 items-center justify-center px-6 text-base">
                Ver materiais
              </Link>
              <Link href="/blog" className="inline-flex min-h-12 items-center justify-center gap-2 px-2 text-base font-black text-primary underline decoration-2 underline-offset-4 dark:text-brand-300">
                <ArrowLeft size={18} aria-hidden="true" /> Voltar ao índice
              </Link>
            </div>
          </footer>
        </article>
      </div>

      <div className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-8 lg:px-16">
        <div className="max-w-3xl lg:ml-[18.5rem]">
          <BlogArticleComments articleId={article.id} acceptsComments={acceptsComments} />
        </div>
      </div>
    </div>
  );
}
