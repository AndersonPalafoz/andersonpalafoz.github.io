import Link from "next/link";
import { BookOpen } from "lucide-react";
import { BlogBrowser } from "@/components/blog-browser";
import { getPublicArticles } from "@/lib/public-content";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = {
  title: "Blog | Anderson Palafoz",
  description: "Artigos, dicas e insights sobre ensino de inglês e educação.",
};

export default async function BlogPage() {
  const { articles: allArticles, available } = await getPublicArticles();
  const articles = allArticles.filter((article) => article.published);

  return (
    <div className="w-full">
      <section className="public-hero relative flex min-h-[62vh] items-center px-4 py-20 md:px-8 lg:px-16">
        <div className="pointer-events-none absolute -right-36 top-12 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-muted/60" />
        <div className="mx-auto w-full max-w-7xl">
          <PageHeader
            kicker="Knowledge Hub"
            title={
              <>
                Blog de
                <br />
                <span className="text-primary">Inglês e Educação</span>
              </>
            }
            lede="Artigos, dicas, insights e reflexões sobre ensino de inglês, linguística, educação e tecnologia."
            actions={
              <Link href="#artigos-publicados" className="btn-primary inline-flex min-h-12 items-center justify-center text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">Explorar artigos</Link>
            }
            className="max-w-3xl"
          />
        </div>
      </section>

      <section id="artigos-publicados" className="bg-card px-4 py-20 md:px-8 lg:px-16">
        <div className="mx-auto max-w-7xl">
          {!available ? <EmptyState icon={<BookOpen size={24} aria-hidden="true" />} title="Conteúdo temporariamente indisponível" description="Estamos atualizando o blog. Tente novamente em alguns instantes." action={<Link href="/blog" className="btn-primary inline-flex min-h-12 items-center justify-center">Tentar novamente</Link>} className="mx-auto max-w-2xl px-6 py-12 text-center" /> : articles.length === 0 ? <EmptyState icon={<BookOpen size={24} aria-hidden="true" />} title="Nenhum artigo publicado no momento" description="Volte em breve para acompanhar novos conteúdos — ou comece pelo teste de nível gratuito." action={<div className="flex flex-col gap-3 sm:flex-row"><Link href="/teste-de-nivel" className="btn-primary inline-flex min-h-12 items-center justify-center">Fazer o teste de nível</Link><Link href="/contato" className="btn-secondary inline-flex min-h-12 items-center justify-center">Falar com Anderson</Link></div>} className="mx-auto max-w-2xl px-6 py-12 text-center" /> : <BlogBrowser articles={articles} />}
        </div>
      </section>

      <section className="bg-primary px-4 py-20 md:px-8 lg:px-16">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <h2 className="text-4xl font-bold text-white md:text-5xl">Quer conversar sobre os conteúdos?</h2>
          <p className="text-lg text-white/85">Envie uma mensagem para tirar dúvidas, sugerir temas ou conhecer os projetos educacionais.</p>
          <Link href="/contato" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 py-3 font-semibold text-primary transition hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600">Fale com Anderson</Link>
        </div>
      </section>
    </div>
  );
}
