import Link from "next/link";
import { ArrowLeft, Cookie } from "lucide-react";

export const metadata = {
  title: "Cookies e Privacidade | Anderson Palafoz",
  description: "Informações sobre o uso de cookies e tecnologias de acessibilidade na plataforma Anderson Palafoz.",
  alternates: {
    canonical: "/privacidade",
  },
};

export default function PrivacidadePage() {
  return (
    <main className="min-h-screen bg-muted/60 px-4 py-16 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-10">
        <header>
          <Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary transition hover:text-primary">
            <ArrowLeft size={16} aria-hidden="true" /> Voltar para a página inicial
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-primary dark:border-border dark:bg-card dark:text-red-300">
            <Cookie size={16} aria-hidden="true" /> Transparência e privacidade
          </div>
          <h1 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">Cookies e privacidade</h1>
          <p className="mt-4 text-base text-muted-foreground dark:text-muted-foreground">Última atualização: 16 de novembro de 2026</p>
        </header>

        <div className="space-y-8 text-base leading-8 text-muted-foreground dark:text-muted-foreground">
          <section className="space-y-3">
            <h2 className="text-2xl font-black text-foreground dark:text-foreground">1. Como usamos cookies</h2>
            <p>Usamos cookies essenciais para manter sessões, preferências de tema e o funcionamento seguro da plataforma. Também usamos Vercel Web Analytics para medir, de forma agregada, visitas a páginas públicas e cliques em CTAs. O Analytics não usa cookies; o aviso exibido no site registra apenas a escolha de consentimento no navegador.</p>
          </section>
          <section className="space-y-3">
            <h2 className="text-2xl font-black text-foreground dark:text-foreground">2. Cookies essenciais</h2>
            <p>Os cookies essenciais não são usados para publicidade. Eles ajudam a manter sua autenticação, lembrar preferências e proteger áreas restritas do aluno, professor e administração.</p>
          </section>
          <section className="space-y-3">
            <h2 className="text-2xl font-black text-foreground dark:text-foreground">3. Métricas de navegação</h2>
            <p>O Vercel Web Analytics registra métricas agregadas de páginas públicas e cliques nos CTAs de WhatsApp e cursos. Não enviamos conteúdo de formulários ou mensagens nem identificadores de conta nesses eventos; áreas privadas são excluídas. A ferramenta não usa cookies.</p>
          </section>
          <section className="space-y-3">
            <h2 className="text-2xl font-black text-foreground dark:text-foreground">4. Acessibilidade com VLibras</h2>
            <p>O site disponibiliza o VLibras, um recurso de acessibilidade carregado a partir de <strong>vlibras.gov.br</strong>. Ao utilizar o recurso, o navegador pode realizar uma conexão com o serviço externo para carregar o widget.</p>
          </section>
          <section className="space-y-3">
            <h2 className="text-2xl font-black text-foreground dark:text-foreground">5. Como gerenciar suas preferências</h2>
            <p>Você pode apagar cookies nas configurações do navegador. Isso pode encerrar sua sessão ou restaurar preferências padrão. Para saber como tratamos os dados pessoais, consulte a nossa <Link href="/politica-privacidade" className="font-bold text-primary hover:underline">Política de Privacidade</Link>.</p>
          </section>
        </div>

        <footer className="border-t border-border pt-8 dark:border-border">
          <Link href="/contato" className="text-sm font-bold text-primary transition hover:text-primary hover:underline">Dúvidas sobre privacidade? Fale conosco.</Link>
        </footer>
      </div>
    </main>
  );
}
