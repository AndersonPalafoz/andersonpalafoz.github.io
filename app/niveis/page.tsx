import Link from "next/link";
import { ArrowRight, Check, MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import { buildWhatsAppUrl, CONTACT_PHONE_DISPLAY } from "@/lib/contact";
import { ENGLISH_LEVELS } from "@/lib/levels";
import { breadcrumbSchema, publicMetadata, SITE_URL } from "@/lib/seo";
import { safeJsonLd } from "@/lib/json-ld";

export const metadata = publicMetadata({
  title: "Níveis de inglês A1, A2, B1 e B2 | Anderson Palafoz",
  description:
    "Entenda o que você consegue fazer em cada nível de inglês, do A1 ao B2, com Anderson Palafoz em Salvador e online. Teste de nível e experimental gratuitos, sem promessa de prazo.",
  path: "/niveis",
});

const faq = [
  {
    question: "Como descubro meu nível?",
    answer:
      "Faça o teste gratuito de nível do site para ter uma estimativa inicial e confirme em conversa na aula experimental online gratuita, de cerca de 30 minutos. O teste é uma orientação de partida, não uma certificação oficial de proficiência.",
  },
  {
    question: "Em quanto tempo passo de um nível para outro?",
    answer:
      "Não prometo resultado em prazo fechado. O avanço depende do nível inicial, da frequência das aulas e do estudo entre elas. Na experimental, definimos uma meta realista para o seu objetivo e o caminho nível a nível.",
  },
  {
    question: "Vocês trabalham acima do B2?",
    answer:
      "As aulas próprias são organizadas do A1 ao B2. A biblioteca de materiais pode avançar para C1 e C2 conforme o objetivo de estudo.",
  },
  {
    question: "Recebo certificado ao concluir um nível?",
    answer:
      "Ao concluir um nível, você recebe certificado de conclusão do meu curso, com verificação pública do código. Ele não é certificação oficial de proficiência.",
  },
];

export default function NiveisPage() {
  const whatsappUrl = buildWhatsAppUrl(
    "Olá, Anderson!\n\nQuero descobrir meu nível de inglês e agendar uma aula experimental gratuita.",
  );
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbSchema([
        { name: "Início", path: "/" },
        { name: "Cursos", path: "/cursos" },
        { name: "Níveis A1–B2", path: "/niveis" },
      ]),
      {
        "@type": "Service",
        name: "Aulas de inglês do A1 ao B2 — Anderson Palafoz / Professor de Inglês",
        description:
          "Aulas de inglês organizadas por nível, do A1 ao B2, em Salvador e online, com teste de nível e aula experimental gratuitos.",
        url: `${SITE_URL}/niveis`,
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
            <span aria-current="page">Níveis A1–B2</span>
          </nav>
          <PageHeader
            kicker="Anderson Palafoz / Professor de Inglês"
            title="Níveis de inglês: do A1 ao B2"
            lede="Veja, em linguagem simples, o que você passa a conseguir fazer em cada nível. As aulas começam do seu ponto atual — sem pular etapas e sem repetir o que você já sabe."
          />
          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link href="/teste-de-nivel" className="btn-primary min-h-12">
              Fazer o teste de nível gratuito
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <TrackedWhatsAppLink href={whatsappUrl} placement="niveis" action="experimental" className="btn-secondary min-h-12">
              <MessageCircle size={18} aria-hidden="true" />
              Agendar experimental gratuita
            </TrackedWhatsAppLink>
          </div>
          <p className="mt-4 text-base leading-6 text-muted-foreground">
            A experimental é online, gratuita e dura cerca de 30 minutos. WhatsApp: {CONTACT_PHONE_DISPLAY}.
          </p>
        </div>
      </section>

      <section className="border-t border-border px-4 py-16 md:px-8 lg:px-16" aria-labelledby="niveis-title">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <span className="section-kicker">Um passo de cada vez</span>
            <h2 id="niveis-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
              O que muda em cada nível
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Nível não é só gramática: é o que você consegue fazer falando, ouvindo, lendo e escrevendo. Por isso, em toda aula você usa o inglês em situações reais, com correção na hora.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            {ENGLISH_LEVELS.map((level) => (
              <article key={level.code} className="surface-card p-6 sm:p-8" aria-labelledby={`nivel-${level.code.toLowerCase()}`}>
                <p className="text-4xl font-black text-primary dark:text-brand-300">{level.code}</p>
                <h3 id={`nivel-${level.code.toLowerCase()}`} className="mt-2 text-2xl font-black text-foreground">
                  {level.title}
                </h3>
                <p className="mt-3 text-base leading-7 text-muted-foreground">{level.summary}</p>

                <h4 className="mt-6 text-base font-black uppercase tracking-[0.08em] text-foreground">Você passa a conseguir</h4>
                <ul className="mt-3 space-y-2">
                  {level.canDo.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-base leading-6 text-muted-foreground">
                      <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />
                      {item}
                    </li>
                  ))}
                </ul>

                <h4 className="mt-6 text-base font-black uppercase tracking-[0.08em] text-foreground">Foco das aulas</h4>
                <ul className="mt-3 space-y-2">
                  {level.focus.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-base leading-6 text-muted-foreground">
                      <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary dark:text-brand-300" />
                      {item}
                    </li>
                  ))}
                </ul>

                <p className="mt-6 border-t border-border pt-4 text-base leading-7 text-muted-foreground">{level.nextStep}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-muted/60 px-4 py-16 dark:bg-background md:px-8 lg:px-16" aria-labelledby="ritmo-title">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-2">
          <div>
            <span className="section-kicker">Ritmo honesto</span>
            <h2 id="ritmo-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
              Sem promessa de prazo fechado
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Passar de nível leva prática regular. O avanço depende do seu nível inicial, da frequência das aulas e do estudo entre elas. Na experimental, a gente define uma meta realista para o seu objetivo — trabalho, viagem, reforço escolar ou começar do zero.
            </p>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Ao concluir um nível, você recebe certificado de conclusão do meu curso, com verificação pública do código. Ele não é certificação oficial de proficiência.
            </p>
          </div>
          <div className="surface-card p-6 sm:p-8">
            <h3 className="text-2xl font-black text-foreground">Formatos para avançar</h3>
            <ul className="mt-5 space-y-4 text-base leading-7 text-muted-foreground">
              <li><strong className="text-foreground">Individual online — R$ 75/hora.</strong> Ritmo próprio e conteúdo pelo seu objetivo.</li>
              <li><strong className="text-foreground">Individual presencial em Salvador — R$ 100/hora.</strong> Na residência do aluno; bairro e deslocamento confirmados antes de fechar.</li>
              <li><strong className="text-foreground">Turma online — R$ 450/mês.</strong> Só online, 2 aulas por semana, no máximo 8 alunos do mesmo nível.</li>
            </ul>
            <p className="mt-5 text-base leading-7 text-muted-foreground">
              A aula padrão dura 1 hora, com material digital incluído. Nos meus cursos próprios, não atendo terças e sábados.
            </p>
            <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap">
              <Link href="/planos" className="btn-primary min-h-12">Ver planos e preços</Link>
              <Link href="/salvador" className="btn-secondary min-h-12">Presencial em Salvador e online</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="px-4 py-16 md:px-8 lg:px-16" aria-labelledby="perguntas-niveis-title">
        <div className="mx-auto max-w-4xl">
          <span className="section-kicker">Perguntas frequentes</span>
          <h2 id="perguntas-niveis-title" className="mt-4 text-3xl font-black tracking-tight text-foreground md:text-4xl">
            Dúvidas sobre os níveis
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
            <h2 className="text-2xl font-black text-foreground">Descubra de onde você parte</h2>
            <p className="mt-3 text-base leading-7 text-muted-foreground">
              Faça o teste gratuito e confirme o nível em conversa na experimental online de cerca de 30 minutos, sem compromisso de fechar plano.
            </p>
            <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Link href="/teste-de-nivel" className="btn-primary min-h-12">Fazer o teste gratuito</Link>
              <TrackedWhatsAppLink href={whatsappUrl} placement="niveis" action="whatsapp" className="btn-secondary min-h-12">
                <MessageCircle size={18} aria-hidden="true" />
                Chamar no WhatsApp {CONTACT_PHONE_DISPLAY}
              </TrackedWhatsAppLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
