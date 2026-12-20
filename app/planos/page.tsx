import { ArrowRight, CalendarDays, Check, Clock, FileText, GraduationCap, Home, MessageCircle, MonitorSmartphone, Users } from "lucide-react";
import { buildWhatsAppUrl, CONTACT_WHATSAPP_HOMEPAGE_URL, CONTACT_WHATSAPP_TRIAL_URL } from "@/lib/contact";
import { PageHeader } from "@/components/page-header";

export const metadata = {
  title: "Planos e preços | Anderson Palafoz",
  description:
    "Preços das aulas de inglês de Anderson Palafoz: individual online e presencial, turma online, pacotes e aula experimental.",
  alternates: {
    canonical: "/planos",
  },
};

const includedItems = [
  { icon: FileText, text: "Material digital incluído" },
  { icon: GraduationCap, text: "Acesso à plataforma incluído" },
];

export default function PlanosPage() {
  return (
    <div className="w-full">
      {/* Hero */}
      <section className="public-hero relative flex min-h-[52vh] items-center px-4 py-20 md:px-8 lg:px-16">
        <div className="mx-auto w-full max-w-7xl">
          <div className="max-w-3xl space-y-8">
            <PageHeader
              kicker="Planos e preços"
              title={
                <>
                  Preços claros,
                  <span className="text-primary"> sem surpresa</span>
                </>
              }
              lede="Aulas de inglês online e presenciais, com material digital e acesso à plataforma incluídos em todos os planos. Escolha o formato que cabe na sua rotina."
            />
          </div>
        </div>
      </section>

      {/* Planos */}
      <section className="bg-white px-4 py-20 dark:bg-background md:px-8 lg:px-16" aria-labelledby="planos-title">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 max-w-2xl">
            <span className="section-kicker">Escolha seu formato</span>
            <h2 id="planos-title" className="mt-4 text-4xl font-black text-foreground dark:text-foreground md:text-5xl">
              Três jeitos de estudar comigo
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground dark:text-muted-foreground">
              A aula padrão dura 1 hora. Os dias e horários a gente combina — nos meus cursos próprios, não atendo terças e sábados.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Individual online */}
            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-primary">
                <MonitorSmartphone size={16} aria-hidden="true" />
                Individual online
              </p>
              <p className="mt-5">
                <span className="text-4xl font-black text-foreground dark:text-foreground">R$ 75</span>
                <span className="text-muted-foreground dark:text-muted-foreground"> /hora</span>
              </p>
              <ul className="mt-6 space-y-3 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />Aula de 1 hora, só você e eu</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />Online, de onde você estiver</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />Dias e horários a combinar</li>
                {includedItems.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2"><Icon size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />{text}</li>
                ))}
              </ul>
              <div className="mt-6 space-y-2 border-t border-border pt-6 text-sm">
                <p className="font-bold text-foreground dark:text-foreground">Pacotes — quanto mais aulas, menor o preço:</p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">4 aulas — <strong className="text-foreground dark:text-foreground">R$ 280</strong> <span className="line-through">R$ 300</span></p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">8 aulas — <strong className="text-foreground dark:text-foreground">R$ 540</strong> <span className="line-through">R$ 600</span></p>
              </div>
              <a
                href={buildWhatsAppUrl("Olá, Anderson!\n\nQuero saber mais sobre a aula individual online.")}
                target="_blank"
                rel="noreferrer"
                className="btn-primary mt-8 min-h-12 w-full"
              >
                <MessageCircle size={18} aria-hidden="true" />
                Quero a individual online
              </a>
            </article>

            {/* Individual presencial */}
            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-primary">
                <Home size={16} aria-hidden="true" />
                Individual presencial
              </p>
              <p className="mt-5">
                <span className="text-4xl font-black text-foreground dark:text-foreground">R$ 100</span>
                <span className="text-muted-foreground dark:text-muted-foreground"> /hora</span>
              </p>
              <ul className="mt-6 space-y-3 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />Aula de 1 hora, só você e eu</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />Na sua casa — o presencial é sempre na residência do aluno</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />Dias e horários a combinar</li>
                {includedItems.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2"><Icon size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />{text}</li>
                ))}
              </ul>
              <div className="mt-6 space-y-2 border-t border-border pt-6 text-sm">
                <p className="font-bold text-foreground dark:text-foreground">Pacotes — quanto mais aulas, menor o preço:</p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">4 aulas — <strong className="text-foreground dark:text-foreground">R$ 370</strong> <span className="line-through">R$ 400</span></p>
                <p className="leading-6 text-muted-foreground dark:text-muted-foreground">8 aulas — <strong className="text-foreground dark:text-foreground">R$ 740</strong> <span className="line-through">R$ 800</span></p>
              </div>
              <a
                href={buildWhatsAppUrl("Olá, Anderson!\n\nQuero saber mais sobre a aula individual presencial.")}
                target="_blank"
                rel="noreferrer"
                className="btn-primary mt-8 min-h-12 w-full"
              >
                <MessageCircle size={18} aria-hidden="true" />
                Quero a presencial
              </a>
            </article>

            {/* Turma online */}
            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-primary">
                <Users size={16} aria-hidden="true" />
                Turma online
              </p>
              <p className="mt-5">
                <span className="text-4xl font-black text-foreground dark:text-foreground">R$ 450</span>
                <span className="text-muted-foreground dark:text-muted-foreground"> /mês</span>
              </p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
                Turma só online, com 4 a 8 alunos.
              </p>
              <ul className="mt-6 space-y-3 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />Aula de 1 hora, em turma só online</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />Dias a combinar — nos meus cursos próprios, não atendo terças e sábados</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />No máximo 8 alunos por turma</li>
                <li className="flex items-start gap-2"><Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />A turma só abre com no mínimo 4 alunos</li>
                {includedItems.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-2"><Icon size={16} aria-hidden="true" className="mt-1 shrink-0 text-primary" />{text}</li>
                ))}
              </ul>
              <a
                href={buildWhatsAppUrl("Olá, Anderson!\n\nQuero saber mais sobre a turma online.")}
                target="_blank"
                rel="noreferrer"
                className="btn-primary mt-8 min-h-12 w-full"
              >
                <MessageCircle size={18} aria-hidden="true" />
                Quero entrar numa turma
              </a>
            </article>
          </div>
        </div>
      </section>

      {/* Regras */}
      <section className="border-y border-border bg-muted/60 px-4 py-16 dark:border-border dark:bg-background md:px-8 lg:px-16" aria-labelledby="regras-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-primary">Antes de escolher</p>
            <h2 id="regras-title" className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground md:text-4xl">Vale saber</h2>
          </div>
          <ul className="mt-8 max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {[
              { icon: Clock, text: "A aula padrão dura 1 hora. Os dias e horários a gente combina — nos meus cursos próprios, não atendo terças e sábados." },
              { icon: Users, text: "A turma é só online e só abre com no mínimo 4 alunos. No máximo 8 por turma, para todo mundo falar de verdade." },
              { icon: Home, text: "O presencial é só individual e acontece sempre na residência do aluno. Não tenho espaço para turmas presenciais." },
              { icon: FileText, text: "O material digital está incluído em todos os planos. Se preferir impresso, o adicional é de R$ 5 por aula." },
              { icon: MessageCircle, text: "Você escolhe como pagar. A forma de pagamento a gente combina pelo WhatsApp." },
              { icon: CalendarDays, text: "A aula experimental é gratuita, sempre online e mais curta — mesmo para os cursos presenciais." },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-5 py-5">
                <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                <span className="text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Como começar */}
      <section className="bg-white px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="comecar-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-primary">Como começar</p>
            <h2 id="comecar-title" className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground md:text-4xl">Três passos e você já está estudando</h2>
          </div>
          <ol className="mt-8 max-w-3xl space-y-0 divide-y divide-border border-y border-border">
            {[
              { title: "Descubra seu nível", text: "Faça o teste de nível gratuito do site para a gente saber de onde começar.", href: "/teste-de-nivel", linkLabel: "Fazer o teste de nível" },
              { title: "Chame no WhatsApp", text: "A gente conversa sobre seu objetivo, seu nível e o melhor formato para a sua rotina.", href: CONTACT_WHATSAPP_HOMEPAGE_URL, linkLabel: "Chamar no WhatsApp" },
              { title: "Agende a aula experimental", text: "Uma aula online, gratuita e mais curta, para você conhecer o jeito de ensinar antes de decidir.", href: CONTACT_WHATSAPP_TRIAL_URL, linkLabel: "Agendar aula experimental" },
            ].map(({ title, text, href, linkLabel }, index) => (
              <li key={title} className="flex items-start gap-5 py-5">
                <span className="text-2xl font-semibold text-primary">0{index + 1}</span>
                <span className="min-w-0">
                  <span className="block font-black text-foreground dark:text-foreground">{title}</span>
                  <span className="mt-1 block text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{text}</span>
                  <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noreferrer" : undefined} className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-primary hover:text-brand-800 dark:text-brand-300">
                    {linkLabel}
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary px-4 py-20 md:px-8 lg:px-16">
        <div className="mx-auto max-w-4xl space-y-8 text-center">
          <h2 className="text-4xl font-bold text-white md:text-5xl">Ainda em dúvida? Fala comigo no WhatsApp.</h2>
          <p className="text-lg text-brand-100">
            Me diz seu objetivo e a sua rotina que a gente escolhe juntos o melhor formato para você.
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <a href={CONTACT_WHATSAPP_HOMEPAGE_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-8 py-4 text-lg font-semibold text-primary transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600">
              <MessageCircle size={20} aria-hidden="true" />
              Falar no WhatsApp
            </a>
            <a href={CONTACT_WHATSAPP_TRIAL_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/70 px-8 py-4 text-lg font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Agendar aula experimental
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
