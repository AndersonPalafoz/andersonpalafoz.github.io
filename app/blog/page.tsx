import Link from "next/link";
import { BlogBrowser } from "@/components/blog-browser";
import { getPublicArticles } from "@/lib/public-content";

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
          <div className="max-w-3xl space-y-8">
            <div className="space-y-4">
              <span className="section-kicker">Knowledge Hub</span>
              <h1 className="text-4xl font-black leading-tight tracking-tight text-foreground dark:text-foreground sm:text-5xl md:text-6xl">Blog de<br /><span className="text-primary">Inglês e Educação</span></h1>
              <p className="text-lg leading-relaxed text-muted-foreground dark:text-muted-foreground">Artigos, dicas, insights e reflexões sobre ensino de inglês, linguística, educação e tecnologia.</p>
            </div>
            <Link href="#artigos-publicados" className="inline-flex rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white transition hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">Explorar artigos</Link>
          </div>
        </div>
      </section>

      <section id="artigos-publicados" className="bg-card px-4 py-20 md:px-8 lg:px-16">
        <div className="mx-auto max-w-7xl">
          {!available ? <div className="mx-auto max-w-2xl rounded-2xl border border-border dark:border-border bg-muted dark:bg-card p-8 text-center"><h2 className="text-xl font-bold text-foreground dark:text-foreground">Conteúdo temporariamente indisponível</h2><p className="mt-3 text-muted-foreground dark:text-muted-foreground">Estamos atualizando o blog. Tente novamente em alguns instantes.</p></div> : articles.length === 0 ? <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-border dark:border-border bg-muted/60 dark:bg-card/60 p-10 text-center"><h2 className="text-xl font-bold text-foreground dark:text-foreground">Nenhum artigo publicado no momento</h2><p className="mt-3 text-muted-foreground dark:text-muted-foreground">Volte em breve para acompanhar novos conteúdos.</p></div> : <BlogBrowser articles={articles} />}
        </div>
      </section>

      <section className="bg-stone-800 px-4 py-20 dark:bg-stone-900 md:px-8 lg:px-16">
        <div className="mx-auto max-w-4xl space-y-6 text-center">
          <h2 className="text-4xl font-bold text-white md:text-5xl">Quer conversar sobre os conteúdos?</h2>
          <p className="text-lg text-muted-foreground">Envie uma mensagem para tirar dúvidas, sugerir temas ou conhecer os projetos educacionais.</p>
          <Link href="/contato" className="inline-flex rounded-xl bg-white dark:bg-card px-6 py-3 font-semibold text-primary transition hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-red-600">Fale com Anderson</Link>
        </div>
      </section>
    </div>
  );
}
