import Link from "next/link";
import { ArrowRight, Check, MessageCircle } from "lucide-react";
import { buildWhatsAppUrl, CONTACT_PHONE_DISPLAY } from "@/lib/contact";
import { OBJECTIVES, type Objective } from "@/lib/objectives";
import { breadcrumbSchema, SITE_URL } from "@/lib/seo";
import { PageHeader } from "@/components/page-header";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import { safeJsonLd } from "@/lib/json-ld";

/**
 * Página pública por objetivo de estudo.
 * Só fatos já publicados: formatos, preços, experimental, teste de nível,
 * certificado de conclusão (não proficiência oficial) e dias de atendimento.
 * Schema apenas com esses fatos reais — sem avaliação ou promessa inventada.
 */
export function ObjectivePage({ objective }: { objective: Objective }) {
  const whatsappUrl = buildWhatsAppUrl(objective.whatsappMessage);
  const placement = `objetivo-${objective.slug}`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbSchema([
        { name: "Início", path: "/" },
        { name: "Cursos", path: "/cursos" },
        { name: objective.label, path: objective.path },
      ]),
      {
        "@type": "Service",
        name: `${objective.heading} — Anderson Palafoz / Professor de Inglês`,
        description: objective.metadataDescription,
        url: `${SITE_URL}${objective.path}`,
        provider: {
          "@type": "Person",
          name: "Anderson Palafoz",
          jobTitle: "Professor de inglês",
          telephone: "+55-71-99122-2257",
          url: `${SITE_URL}/sobre`,
        },
        areaServed: ["Salvador", "Brasil (online)"],
        makesOffer: [
          { "@type": "Offer", name: "Aula individual online de inglês (1 hora)", price: "75.00", priceCurrency: "BRL", url: `${SITE_URL}/planos` },
          { "@type": "Offer", name: "Aula individual presencial de inglês em Salvador (1 hora)", price: "100.00", priceCurrency: "BRL", url: `${SITE_URL}/planos` },
          { "@type": "Offer", name: "Turma online de inglês (mensalidade, máximo 8 alunos)", price: "450.00", priceCurrency: "BRL", url: `${SITE_URL}/planos` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: objective.faq.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
    ],
  };

  return (
    <div className="w-full bg-white dark:bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />

      <section className="public-hero px-4 py-16 md:px-8 lg:px-16 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <nav aria-label="Você está aqui" className="mb-6 text-base text-muted-foreground">
            <Link href="/" className="font-bold text-primary hover:underline dark:text-brand-300">Início</Link>
            {" / "}
            <Link href="/cursos" className="font-bold text-primary hover:underline dark:text-brand-300">Cursos</Link>
            {" / "}
            <span aria-current="page">{objective.label}</span>
          </nav>
          <PageHeader kicker="Anderson Palafoz / Professor de Inglês" title={objective.heading} lede={objective.lede} />
          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <TrackedWhatsAppLink href={whatsappUrl} placement={placement} action="experimental" className="btn-primary min-h-12">
              <MessageCircle size={18} aria-hidden="true" />
              Agende a experimental online gratuita
            </TrackedWhatsAppLink>
            <Link href="/teste-de-nivel" className="btn-secondary min-h-12">
              Fazer o teste de nível gratuito
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-4 text-base leading-6 text-muted-foreground">
            A experimental é online, gratuita e dura cerca de 30 minutos — mesmo para quem quer aula presencial. WhatsApp: {CONTACT_PHONE_DISPLAY}.
          </p>
        </div>
      </section>

      <section className="border-t border-border px-4 py-16 md:px-8 lg:px-16" aria-labelledby="situacoes-title">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2">
          <div>
            <span className="section-kicker">Situações reais</span>
            <h2 id="situacoes-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
              O que você quer conseguir fazer em inglês
            </h2>
            <ul className="mt-6 space-y-3">
              {objective.situations.map((item) => (
                <li key={item} className="flex items-start gap-2 text-base leading-6 text-muted-foreground">
                  <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <span className="section-kicker">Como a gente pratica</span>
            <h2 className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
              Você fala inglês em toda aula
            </h2>
            <ul className="mt-6 space-y-3">
              {objective.practice.map((item) => (
                <li key={item} className="flex items-start gap-2 text-base leading-6 text-muted-foreground">
                  <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-base leading-7 text-muted-foreground">{objective.formatNote}</p>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-muted/60 px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="formatos-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <span className="section-kicker">Formatos e preços</span>
            <h2 id="formatos-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
              Os mesmos formatos, preços claros
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              A aula padrão dura 1 hora, com material digital incluído. Os dias e horários a gente combina — nos meus cursos próprios, não atendo terças e sábados.
            </p>
          </div>
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {[
              { name: "Individual online", price: "R$ 75", unit: "/hora", text: "Aula de 1 hora, só você e eu, online de onde você estiver. Dias e horários a combinar." },
              { name: "Individual presencial", price: "R$ 100", unit: "/hora", text: "Aula de 1 hora na residência do aluno, em Salvador. Bairro e deslocamento confirmados antes de fechar." },
              { name: "Turma online", price: "R$ 450", unit: "/aluno/mês", text: "Turma só online, 2 aulas por semana de 1 hora (cerca de 8h/mês = R$ 56,25/hora), com no máximo 8 alunos do mesmo nível." },
            ].map((format) => (
              <article key={format.name} className="surface-card p-6 sm:p-8">
                <h3 className="text-base font-black uppercase tracking-[0.08em] text-primary dark:text-brand-300">{format.name}</h3>
                <p className="mt-4">
                  <span className="text-4xl font-black text-foreground">{format.price}</span>
                  <span className="text-base text-muted-foreground"> {format.unit}</span>
                </p>
                <p className="mt-4 text-base leading-6 text-muted-foreground">{format.text}</p>
              </article>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-base leading-7 text-muted-foreground">
            Ao concluir um nível, você recebe certificado de conclusão do meu curso — ele não é certificação oficial de proficiência.{" "}
            <Link href="/planos" className="font-bold text-primary hover:underline dark:text-brand-300">
              Ver planos, pacotes e condições completas
            </Link>
          </p>
        </div>
      </section>

      <section className="px-4 py-16 md:px-8 lg:px-16" aria-labelledby="perguntas-title">
        <div className="mx-auto max-w-4xl">
          <span className="section-kicker">Perguntas frequentes</span>
          <h2 id="perguntas-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
            Dúvidas sobre esse objetivo
          </h2>
          <div className="mt-8 space-y-3">
            {objective.faq.map((item) => (
              <details key={item.question} className="group rounded-lg border border-border bg-muted/60 px-5 py-4 shadow-sm transition open:border-primary/25 dark:bg-card sm:px-6">
                <summary className="cursor-pointer list-none pr-10 text-base font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/30 [&::-webkit-details-marker]:hidden">
                  <span className="relative block after:absolute after:right-0 after:top-1/2 after:-translate-y-1/2 after:text-2xl after:font-normal after:text-primary after:content-['+'] group-open:after:content-['−']">
                    {item.question}
                  </span>
                </summary>
                <p className="max-w-3xl pt-3 text-base leading-7 text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>

          <nav aria-label="Outros objetivos" className="mt-12">
            <h2 className="text-2xl font-black text-foreground">Outro objetivo?</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {OBJECTIVES.filter((item) => item.slug !== objective.slug).map((item) => (
                <li key={item.slug}>
                  <Link
                    href={item.path}
                    className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-base font-bold text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:border-brand-300 dark:hover:text-brand-300"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-12 rounded-lg border border-border bg-white p-6 shadow-sm dark:bg-card sm:p-8">
            <h2 className="text-2xl font-black text-foreground">Comece pela experimental gratuita</h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Online, cerca de 30 minutos: confirmo seu nível em conversa, entendo seu objetivo e indico o formato. Sem compromisso de fechar plano.
            </p>
            <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <TrackedWhatsAppLink href={whatsappUrl} placement={placement} action="whatsapp" className="btn-primary min-h-12">
                <MessageCircle size={18} aria-hidden="true" />
                Chamar no WhatsApp {CONTACT_PHONE_DISPLAY}
              </TrackedWhatsAppLink>
              <Link href="/cursos" className="btn-secondary min-h-12">
                Ver cursos e trilhas
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
