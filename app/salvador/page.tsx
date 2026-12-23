import Link from "next/link";
import { ArrowRight, Check, Home, MessageCircle, MonitorSmartphone, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import { buildWhatsAppUrl, CONTACT_PHONE_DISPLAY } from "@/lib/contact";
import { breadcrumbSchema, publicMetadata, SITE_URL } from "@/lib/seo";
import { safeJsonLd } from "@/lib/json-ld";

export const metadata = publicMetadata({
  title: "Aulas de inglês em Salvador e online | Anderson Palafoz",
  description:
    "Aulas de inglês em Salvador com Anderson Palafoz: individual presencial na residência do aluno, individual online e turma online, do A1 ao B2. Experimental online gratuita.",
  path: "/salvador",
});

const faq = [
  {
    question: "Onde acontece a aula presencial?",
    answer:
      "A aula presencial é individual e acontece na residência do aluno, em Salvador. Bairro e deslocamento são confirmados no WhatsApp antes de fechar qualquer plano.",
  },
  {
    question: "Você atende quais bairros de Salvador?",
    answer:
      "Não publico uma lista fechada de bairros porque a viabilidade depende do endereço e do horário. Me chame no WhatsApp informando seu bairro: confirmo o deslocamento antes de qualquer pagamento. Para endereços com deslocamento maior, em geral combinamos no mínimo 2 aulas seguidas no mesmo dia.",
  },
  {
    question: "A aula experimental também é presencial?",
    answer:
      "Não. A aula experimental é gratuita, sempre online e dura cerca de 30 minutos — mesmo para quem quer o presencial. Nela, confirmo seu nível em conversa e indico o formato mais adequado.",
  },
  {
    question: "Existe turma presencial?",
    answer:
      "Não. A turma é só online, com 2 aulas por semana de 1 hora e no máximo 8 alunos do mesmo nível. O presencial é somente individual.",
  },
  {
    question: "Quais dias você atende?",
    answer:
      "Dias e horários são combinados conforme o formato e a disponibilidade. Nos meus cursos próprios, não atendo terças e sábados.",
  },
];

export default function SalvadorPage() {
  const presencialUrl = buildWhatsAppUrl(
    "Olá, Anderson!\n\nQuero saber mais sobre a aula individual presencial em Salvador. Meu bairro é: ",
  );
  const experimentalUrl = buildWhatsAppUrl(
    "Olá, Anderson!\n\nMoro em Salvador e quero agendar uma aula experimental online gratuita.",
  );
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbSchema([
        { name: "Início", path: "/" },
        { name: "Cursos", path: "/cursos" },
        { name: "Salvador e online", path: "/salvador" },
      ]),
      {
        "@type": "Service",
        name: "Aulas de inglês em Salvador e online — Anderson Palafoz / Professor de Inglês",
        description:
          "Aulas de inglês do A1 ao B2 em Salvador e online: individual presencial na residência do aluno, individual online e turma online.",
        url: `${SITE_URL}/salvador`,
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
        mainEntity: faq.map((item) => ({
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
            <span aria-current="page">Salvador e online</span>
          </nav>
          <PageHeader
            kicker="Anderson Palafoz / Professor de Inglês"
            title="Aulas de inglês em Salvador e online"
            lede="Estude do A1 ao B2 com acompanhamento de perto: presencial individual na sua residência em Salvador, individual online de onde você estiver ou turma online com alunos do mesmo nível."
          />
          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <TrackedWhatsAppLink href={experimentalUrl} placement="salvador" action="experimental" className="btn-primary min-h-12">
              <MessageCircle size={18} aria-hidden="true" />
              Agendar experimental online gratuita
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

      <section className="border-t border-border px-4 py-16 md:px-8 lg:px-16" aria-labelledby="formatos-salvador-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <span className="section-kicker">Formatos e preços</span>
            <h2 id="formatos-salvador-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
              Escolha onde e como estudar
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              A aula padrão dura 1 hora, com material digital incluído. Dias e horários são combinados — nos meus cursos próprios, não atendo terças e sábados.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-base font-black uppercase tracking-[0.08em] text-primary dark:text-brand-300">
                <Home size={18} aria-hidden="true" /> Individual presencial
              </p>
              <p className="mt-5"><span className="text-4xl font-black text-foreground">R$ 100</span><span className="text-base text-muted-foreground"> /hora</span></p>
              <ul className="mt-6 space-y-3 text-base leading-6 text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Na residência do aluno, em Salvador</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Só você e eu, no seu ritmo e objetivo</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Bairro e deslocamento confirmados antes de fechar</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Pacotes: 4 aulas por R$ 370; 8 aulas por R$ 740</li>
              </ul>
              <TrackedWhatsAppLink href={presencialUrl} placement="salvador" action="individual-presencial" className="btn-primary mt-auto min-h-12 w-full">
                <MessageCircle size={18} aria-hidden="true" /> Informar meu bairro
              </TrackedWhatsAppLink>
            </article>

            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-base font-black uppercase tracking-[0.08em] text-primary dark:text-brand-300">
                <MonitorSmartphone size={18} aria-hidden="true" /> Individual online
              </p>
              <p className="mt-5"><span className="text-4xl font-black text-foreground">R$ 75</span><span className="text-base text-muted-foreground"> /hora</span></p>
              <ul className="mt-6 space-y-3 text-base leading-6 text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Online, de onde você estiver</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Conteúdo pelo seu objetivo e nível</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Material digital incluído</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Pacotes: 4 aulas por R$ 280; 8 aulas por R$ 540</li>
              </ul>
              <Link href="/planos" className="btn-secondary mt-auto min-h-12 w-full">Ver planos completos</Link>
            </article>

            <article className="surface-card flex flex-col p-6 sm:p-8">
              <p className="flex items-center gap-2 text-base font-black uppercase tracking-[0.08em] text-primary dark:text-brand-300">
                <Users size={18} aria-hidden="true" /> Turma online
              </p>
              <p className="mt-5"><span className="text-4xl font-black text-foreground">R$ 450</span><span className="text-base text-muted-foreground"> /mês</span></p>
              <ul className="mt-6 space-y-3 text-base leading-6 text-muted-foreground">
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Turma só online, sem deslocamento</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />2 aulas por semana de 1 hora, dias fixos</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />No máximo 8 alunos do mesmo nível</li>
                <li className="flex items-start gap-2"><Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />Rotina fixa para manter constância</li>
              </ul>
              <Link href="/cursos" className="btn-secondary mt-auto min-h-12 w-full">Ver cursos e trilhas</Link>
            </article>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-muted/60 px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="como-funciona-salvador-title">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2">
          <div>
            <span className="section-kicker">Como começar</span>
            <h2 id="como-funciona-salvador-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
              Primeiro a gente conversa online
            </h2>
            <ol className="mt-8 space-y-0 divide-y divide-border border-y border-border">
              {[
                { title: "Descubra seu nível", text: "Faça o teste gratuito de nível para ter uma estimativa inicial, do A1 ao B2." },
                { title: "Experimental online gratuita", text: "Em cerca de 30 minutos, confirmo seu nível em conversa e entendo seu objetivo, sem compromisso." },
                { title: "Confirme formato e condições", text: "Para o presencial, você informa o bairro e confirmamos deslocamento, dias e horários antes de qualquer pagamento." },
              ].map((step, index) => (
                <li key={step.title} className="flex items-start gap-5 py-5">
                  <span className="text-2xl font-semibold text-primary dark:text-brand-300">0{index + 1}</span>
                  <span>
                    <span className="block font-black text-foreground">{step.title}</span>
                    <span className="mt-1 block text-base leading-6 text-muted-foreground">{step.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="surface-card p-6 sm:p-8">
            <h3 className="text-2xl font-black text-foreground">Para qual objetivo?</h3>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              O conteúdo segue o seu objetivo e o seu nível, com fala em toda aula e material digital incluído.
            </p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {[
                ["Trabalho e entrevista", "/objetivos/trabalho-e-entrevista"],
                ["Viagem e conversação", "/objetivos/viagem-e-conversacao"],
                ["Jovens e reforço escolar", "/objetivos/jovens-e-reforco-escolar"],
                ["Começar do zero", "/objetivos/comecar-do-zero"],
                ["Níveis A1–B2", "/niveis"],
              ].map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-base font-bold text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:border-brand-300 dark:hover:text-brand-300">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-base leading-7 text-muted-foreground">
              Ao concluir um nível, você recebe certificado de conclusão do meu curso, com verificação pública do código. Ele não é certificação oficial de proficiência.
            </p>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 md:px-8 lg:px-16" aria-labelledby="perguntas-salvador-title">
        <div className="mx-auto max-w-4xl">
          <span className="section-kicker">Perguntas frequentes</span>
          <h2 id="perguntas-salvador-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
            Dúvidas sobre Salvador e online
          </h2>
          <div className="mt-8 space-y-3">
            {faq.map((item) => (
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

          <div className="mt-12 rounded-lg border border-border bg-white p-6 shadow-sm dark:bg-card sm:p-8">
            <h2 className="text-2xl font-black text-foreground">Quer presencial em Salvador?</h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Me chame no WhatsApp informando seu bairro. Confirmamos deslocamento e condições antes de fechar — e a experimental continua online e gratuita.
            </p>
            <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <TrackedWhatsAppLink href={presencialUrl} placement="salvador" action="whatsapp" className="btn-primary min-h-12">
                <MessageCircle size={18} aria-hidden="true" />
                Chamar no WhatsApp {CONTACT_PHONE_DISPLAY}
              </TrackedWhatsAppLink>
              <Link href="/planos" className="btn-secondary min-h-12">Ver planos e condições</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
