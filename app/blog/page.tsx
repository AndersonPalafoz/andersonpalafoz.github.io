import Link from "next/link";
import { publicMetadata } from "@/lib/seo";
import { BookOpen } from "lucide-react";
import { BlogBrowser } from "@/components/blog-browser";
import { getPublicArticles } from "@/lib/public-content";
import { summarizeArticle } from "@/lib/blog-text";
import { PageHeader } from "@/components/page-header";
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
      published: article.published,
      ...summarizeArticle(article.content),
    }));

  return (
    <div className="w-full">
      <section className="on-brand relative flex min-h-[62vh] items-center bg-[#0B1F3A] px-4 py-20 md:px-8 lg:px-16">
        <div className="mx-auto w-full max-w-7xl">
          <PageHeader
            kicker="Blog · da sala de aula para você"
            title={
              <>
                Inglês sem decoreba,
                <br />
                <span className="text-[#FCA5A5]">do jeito que eu ensino</span>
              </>
            }
            lede="Sou o Anderson, professor de inglês licenciado pela UFBA. Aqui eu escrevo o que uso em aula — gramática em contexto, exemplos de verdade e exercício para praticar. Quer ser meu aluno? Fale comigo."
            actions={
              <Link href="#artigos-publicados" className="btn-primary inline-flex min-h-12 items-center justify-center text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">Explorar artigos</Link>
            }
            className="max-w-3xl"
          />
        </div>
      </section>

      <section id="artigos-publicados" className="bg-card px-4 py-20 md:px-8 lg:px-16">
        <div className="mx-auto max-w-7xl">
          {!available ? <EmptyState icon={<BookOpen size={24} aria-hidden="true" />} title="Conteúdo temporariamente indisponível" description="Estamos atualizando o blog. Tente novamente em alguns instantes." action={<Link href="/blog" className="btn-primary inline-flex min-h-12 items-center justify-center">Tentar novamente</Link>} className="mx-auto max-w-2xl px-6 py-12 text-center" /> : articles.length === 0 ? <EmptyState icon={<BookOpen size={24} aria-hidden="true" />} title="Nenhum artigo publicado no momento" description="Volte em breve para acompanhar novos conteúdos — ou comece pelo teste de nível gratuito." action={<div className="flex flex-col gap-3 sm:flex-row"><Link href="/teste-de-nivel" className="btn-primary inline-flex min-h-12 items-center justify-center">Fazer o teste de nível</Link><Link href="/contato" className="btn-secondary inline-flex min-h-12 items-center justify-center">Fala comigo</Link></div>} className="mx-auto max-w-2xl px-6 py-12 text-center" /> : <BlogBrowser articles={articles} />}
        </div>
      </section>

      <section className="on-brand bg-primary px-4 py-20 md:px-8 lg:px-16 dark:bg-[#B5121B]">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <h2 className="text-4xl font-bold text-white md:text-5xl">Quer ser meu aluno? Fale comigo.</h2>
          <p className="text-lg text-white/85">Tire dúvida, sugira um tema ou agende a experimental gratuita de cerca de 30 minutos.</p>
          <Link href="/contato" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-white px-6 py-3 font-semibold text-primary transition hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600">Fala comigo</Link>
        </div>
      </section>
    </div>
  );
}
