import Link from "next/link";
import { publicMetadata } from "@/lib/seo";
import { ArrowDown, BookOpen } from "lucide-react";
import { BlogBrowser } from "@/components/blog-browser";
import { getPublicArticles } from "@/lib/public-content";
import { summarizeArticle } from "@/lib/blog-text";
import { parseBlogLevel, stripBlogLevelMarker } from "@/lib/blog-level";
import { EmptyState } from "@/components/empty-state";

export const revalidate = 300;

export const metadata = publicMetadata({ title: "Blog | Anderson Palafoz", description: "Artigos práticos de inglês e educação de Anderson Palafoz, ligados a materiais e planos para continuar estudando.", path: "/blog" });

export default async function BlogPage() {
  const { articles: allArticles, available } = await getPublicArticles();
  // Só resumo vai para o cliente: o texto inteiro fica no servidor/artigo.
  const articles = allArticles
    .filter((article) => article.published)
    .map((article) => ({
      id: article.id,
      slug: article.slug,
      title: article.title,
      category: article.category,
      level: parseBlogLevel(article.content, (article as { level?: string }).level),
      published: article.published,
      ...summarizeArticle(stripBlogLevelMarker(article.content ?? "")),
    }));
  const categoryCount = new Set(articles.map((article) => article.category).filter(Boolean)).size;

  return (
    <div className="w-full">
      {/* Cabeçalho de caderno: régua dupla, edição e assinatura — sem o
          bloco navy genérico de página interna. */}
      <section className="bg-white px-4 pb-10 pt-12 dark:bg-background md:px-8 lg:px-16">
        <div className="mx-auto w-full max-w-7xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-y-4 border-double border-[#0B1F3A] py-3 text-base font-black uppercase tracking-[0.16em] text-[#0B1F3A] dark:border-white/70 dark:text-white">
            <span>Blog · da sala de aula para você</span>
            <span className="text-primary dark:text-brand-300">
              {articles.length} {articles.length === 1 ? "artigo" : "artigos"}
              {categoryCount > 0 ? ` · ${categoryCount} ${categoryCount === 1 ? "categoria" : "categorias"}` : ""}
            </span>
          </div>

          <div className="grid items-end gap-8 pt-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div>
              <h1 className="max-w-4xl text-5xl font-black leading-[0.98] text-[#0B1F3A] dark:text-white sm:text-6xl lg:text-7xl">
                Inglês sem decoreba,
                <br />
                <span className="text-[#B5121B] dark:text-brand-300">do jeito que eu ensino</span>
              </h1>
              <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">
                Sou o Anderson, professor de inglês licenciado pela UFBA. Aqui eu escrevo o que uso
                em aula — gramática em contexto, exemplos de verdade e exercício para praticar.
                Quer ser meu aluno? Fale comigo.
              </p>
              <Link
                href="#artigos-publicados"
                className="btn-primary mt-8 inline-flex min-h-12 items-center justify-center gap-2 px-6 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Explorar artigos
                <ArrowDown size={18} aria-hidden="true" />
              </Link>
            </div>

            <aside className="border-2 border-[#0B1F3A] bg-[#F4F6FA] p-6 shadow-[7px_7px_0_rgba(181,18,27,0.22)] dark:border-white/50 dark:bg-card">
              <p className="text-base font-black uppercase tracking-[0.16em] text-primary dark:text-brand-300">
                Como ler este caderno
              </p>
              <ol className="mt-4 list-decimal space-y-3 pl-6 text-base font-bold leading-7 text-[#0B1F3A] dark:text-white">
                <li>Leia a cena e a regra curta.</li>
                <li>Monte frases suas, da sua semana.</li>
                <li>Faça o exercício antes do gabarito.</li>
              </ol>
              <p className="mt-4 border-t-2 border-[#0B1F3A]/15 pt-4 text-base leading-7 text-muted-foreground dark:border-white/20">
                Sem lista de cem itens para decorar: pouco, usado de verdade, fixa.
              </p>
            </aside>
          </div>
        </div>
      </section>

      <section id="artigos-publicados" className="bg-[#F4F6FA] px-4 py-14 dark:bg-background md:px-8 lg:px-16">
        <div className="mx-auto max-w-7xl">
          {!available ? <EmptyState icon={<BookOpen size={24} aria-hidden="true" />} title="Conteúdo temporariamente indisponível" description="Estamos atualizando o blog. Tente novamente em alguns instantes." action={<Link href="/blog" className="btn-primary inline-flex min-h-12 items-center justify-center">Tentar novamente</Link>} className="mx-auto max-w-2xl px-6 py-12 text-center" /> : articles.length === 0 ? <EmptyState icon={<BookOpen size={24} aria-hidden="true" />} title="Nenhum artigo publicado no momento" description="Volte em breve para acompanhar novos conteúdos — ou comece pelo teste de nível gratuito." action={<div className="flex flex-col gap-3 sm:flex-row"><Link href="/teste-de-nivel" className="btn-primary inline-flex min-h-12 items-center justify-center">Fazer o teste de nível</Link><Link href="/contato" className="btn-secondary inline-flex min-h-12 items-center justify-center">Fala comigo</Link></div>} className="mx-auto max-w-2xl px-6 py-12 text-center" /> : <BlogBrowser articles={articles} />}
        </div>
      </section>

      <section className="on-brand bg-primary px-4 py-16 md:px-8 lg:px-16 dark:bg-[#B5121B]">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <h2 className="text-4xl font-bold text-white md:text-5xl">Quer ser meu aluno? Fale comigo.</h2>
          <p className="text-lg text-white/85">Tire dúvida, sugira um tema ou agende a experimental gratuita de cerca de 30 minutos.</p>
          <Link href="/contato" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-white px-6 py-3 font-semibold text-primary transition hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600">Fala comigo</Link>
        </div>
      </section>
    </div>
  );
}
