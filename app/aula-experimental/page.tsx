import Link from "next/link";
import { CalendarCheck2, MessageCircle, Target } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TrialRequestForm } from "@/components/trial-request-form";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Aula experimental gratuita de inglês | Anderson Palafoz",
  description:
    "Aula experimental gratuita online de cerca de 30 minutos com Anderson Palafoz: confirme seu nível, objetivo e formato pelo WhatsApp, sem compromisso.",
  path: "/aula-experimental",
});

const steps = [
  { icon: MessageCircle, title: "Você monta a mensagem", text: "Objetivo, nível e preferência em menos de um minuto." },
  { icon: CalendarCheck2, title: "Eu confirmo o horário", text: "Nada fica reservado automaticamente. Terças e sábados não entram." },
  { icon: Target, title: "Você sai com um plano", text: "Nível confirmado em conversa e próximo passo claro." },
];

export default function AulaExperimentalPage() {
  return (
    <div className="w-full bg-white text-foreground dark:bg-background dark:text-foreground">
      <section className="public-hero px-4 py-10 sm:px-6 sm:py-12 md:px-8 lg:px-16 lg:py-14">
        <div className="mx-auto max-w-6xl">
          <PageHeader
            kicker="Aula experimental gratuita"
            title="30 minutos para descobrir por onde começar"
            lede="Online, gratuita e sem compromisso. Mesmo se você quer aula presencial depois."
            actions={
              <>
                <a href="#agendar" className="btn-primary min-h-12 w-full sm:w-auto">Montar mensagem</a>
                <Link href="/teste-de-nivel" className="btn-secondary min-h-12 w-full sm:w-auto">Fazer teste de nível</Link>
              </>
            }
          />
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, index) => (
              <article key={title} className="surface-card interactive-card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <span className="text-2xl font-black text-primary dark:text-brand-300">0{index + 1}</span>
                </div>
                <h2 className="mt-4 text-xl font-black">{title}</h2>
                <p className="mt-2 text-base leading-6 text-muted-foreground">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section id="agendar" className="scroll-mt-24 bg-background px-4 py-10 sm:px-6 sm:py-12 md:px-8 lg:px-16 lg:py-14">
        <div className="mx-auto max-w-5xl">
          <TrialRequestForm />
          <p className="mt-6 text-center text-base text-muted-foreground">
            Preço ou regra? Veja <Link href="/faq" className="font-bold text-primary underline-offset-4 hover:underline dark:text-brand-300">perguntas frequentes</Link> ou <Link href="/planos" className="font-bold text-primary underline-offset-4 hover:underline dark:text-brand-300">planos e preços</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
