import React from "react";
import { publicMetadata } from "@/lib/seo";
import Link from "next/link";
import {
  ArrowRight,
  Clock3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { ContactForm } from "@/components/contact-form";
import { TrialRequestForm } from "@/components/trial-request-form";
import { getCourseById } from "@/lib/db";
import {
  CONTACT_EMAIL,
  CONTACT_LOCATION,
  CONTACT_LOCATION_URL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_WHATSAPP_HOMEPAGE_URL,
} from "@/lib/contact";
import { PageHeader } from "@/components/page-header";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";

export const metadata = publicMetadata({ title: "Contato | Anderson Palafoz", description: "Fale com Anderson Palafoz, professor de inglês: monte a mensagem da aula experimental gratuita online de cerca de 30 minutos ou envie suas dúvidas pelo formulário, e-mail ou WhatsApp.", path: "/contato" });

const faqItems = [
  {
    pergunta: "Como funciona a aula experimental gratuita?",
    resposta:
      "Ela é online, dura cerca de 30 minutos e serve para a gente se conhecer, confirmar seu nível em conversa e montar o próximo passo. Monte a mensagem no formulário desta página e revise no WhatsApp antes de enviar: nenhum horário fica reservado automaticamente, e terças e sábados não entram nas opções. Eu confirmo a disponibilidade na conversa.",
  },
  {
    pergunta: "Preciso deixar meu contato para ver o resultado do teste de nível?",
    resposta:
      "Não. Você responde às 10 perguntas e vê o resultado na hora, sem cadastro e sem deixar e-mail ou WhatsApp. Só me chama depois, se quiser confirmar o nível na experimental gratuita.",
  },
  {
    pergunta: "Qual é o tempo de resposta?",
    resposta: "Eu mesmo leio e respondo, normalmente em até 24 horas úteis. Se for urgente, o WhatsApp costuma ser o caminho mais rápido.",
  },
  {
    pergunta: "Você oferece aulas particulares?",
    resposta:
      "Sim. Envie uma mensagem contando seu objetivo, nível de inglês e disponibilidade para receber orientações sobre as aulas.",
  },
  {
    pergunta: "Como posso conhecer os cursos?",
    resposta:
      "Veja trilhas e formatos em Cursos e preços em Planos. Se ainda não sabe por onde começar, faça o teste de nível gratuito e depois monte a mensagem da experimental online de cerca de 30 minutos aqui nesta página.",
  },
  {
    pergunta: "Há possibilidade de parcerias?",
    resposta:
      "Sim. Parcerias educacionais, projetos e propostas de conteúdo podem ser enviados pelo formulário ou por e-mail.",
  },
];

type ContactPageProps = {
  searchParams?: Promise<{ curso?: string | string[] }>;
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default async function ContatoPage({ searchParams }: ContactPageProps) {
  const params = searchParams ? await searchParams : {};
  const courseId = Number(firstParam(params.curso));
  let courseContext: {
    courseId: number;
    courseName: string;
    courseType: 3 | 5;
    initialSubject: string;
    initialMessage: string;
  } | undefined;

  if (Number.isInteger(courseId) && courseId > 0) {
    const course = await getCourseById(courseId).catch(() => null);
    const courseType = Number(course?.courseType);
    if (course && (courseType === 3 || courseType === 5)) {
      const normalizedType = courseType as 3 | 5;
      courseContext = {
        courseId: course.id,
        courseName: course.title,
        courseType: normalizedType,
        initialSubject: normalizedType === 5 ? "Agendamento de aula presencial" : "Aulas particulares personalizadas",
        initialMessage: normalizedType === 5
          ? `Olá, Anderson. Tenho interesse em agendar uma aula presencial relacionada ao curso \"${course.title}\" (ID ${course.id}). Gostaria de saber sobre disponibilidade, local e próximos passos.`
          : `Olá, Anderson. Tenho interesse em um percurso particular personalizado relacionado ao curso \"${course.title}\" (ID ${course.id}). Gostaria de conversar sobre meu objetivo, nível e disponibilidade.`,
      };
    }
  }

  return (
    <div className="w-full bg-white text-foreground dark:text-foreground dark:bg-background dark:text-foreground">
      <section className="public-hero relative px-4 py-20 sm:px-6 md:px-8 lg:px-16 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-20">
            <PageHeader
              kicker="Vamos conversar"
              title="Fala comigo"
              lede="Sou Anderson Palafoz, professor de inglês. Quer começar a estudar, tirar uma dúvida sobre um material ou propor uma parceria? Me conta o que você precisa — quem responde sou eu."
              actions={
                <>
                  <a
                    href="#experimental"
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B5121B] sm:w-auto px-5 py-3 text-base font-semibold text-white transition hover:bg-[#8F0E15] focus:outline-none focus:ring-2 focus:ring-[#B5121B] focus:ring-offset-2 active:scale-[0.98]"
                  >
                    <MessageCircle size={18} aria-hidden="true" />
                    Experimental gratuita online
                  </a>
                  <TrackedWhatsAppLink href={CONTACT_WHATSAPP_HOMEPAGE_URL} placement="contato"
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border-2 sm:w-auto border-[#0B1F3A] px-5 py-3 text-base font-semibold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus:outline-none focus:ring-2 focus:ring-[#0B1F3A] focus:ring-offset-2 active:scale-[0.98] dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-[#0B1F3A]"
                  >
                    <Phone size={18} aria-hidden="true" />
                    WhatsApp {CONTACT_PHONE_DISPLAY}
                  </TrackedWhatsAppLink>
                </>
              }
            />

            <div className="rounded-lg border border-border dark:border-border bg-white p-6 shadow-[6px_6px_0_rgba(181,18,27,0.14)] sm:p-8 dark:border-border dark:bg-card/80 dark:shadow-[6px_6px_0_rgba(0,0,0,0.45)]">
              <p className="text-base font-semibold uppercase tracking-[0.16em] text-primary dark:text-brand-300">
                Atendimento
              </p>
              <h2 className="mt-3 text-2xl font-bold text-[#0B1F3A] dark:text-foreground">
                Sem robô vendendo curso
              </h2>
              <p className="mt-3 text-base leading-7 text-muted-foreground dark:text-muted-foreground">
                Você escreve, eu leio e eu respondo. Para a experimental, o formulário abaixo só monta a mensagem: você revisa tudo no WhatsApp antes de enviar, e o horário só existe depois que eu confirmar na conversa.
              </p>
              <p className="mt-4 text-base font-semibold text-foreground dark:text-foreground">— Anderson Palafoz</p>
              <div className="mt-6 flex items-start gap-3 border-t border-border dark:border-border pt-6">
                <Clock3 className="mt-0.5 shrink-0 text-primary dark:text-brand-300" size={20} aria-hidden="true" />
                <div>
                  <p className="font-semibold text-foreground dark:text-foreground">Tempo de resposta</p>
                  <p className="mt-1 text-base leading-6 text-muted-foreground dark:text-muted-foreground">Normalmente em até 24 horas úteis. Urgente? Chama no WhatsApp.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="experimental" className="scroll-mt-24 bg-background px-4 pt-16 sm:px-6 md:px-8 lg:px-16 lg:pt-24">
        <div className="mx-auto max-w-5xl">
          <TrialRequestForm />
        </div>
      </section>

      <section id="mensagem" className="scroll-mt-24 bg-background px-4 py-16 sm:px-6 md:px-8 lg:px-16 lg:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:gap-20">
          <div className="lg:sticky lg:top-28">
            <p className="section-kicker mb-3">
              Encontre o melhor canal
            </p>
            <h2 className="text-3xl font-bold leading-tight sm:text-4xl">
              Escolha como prefere falar
            </h2>
            <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground dark:text-muted-foreground">
              Aula e experimental: WhatsApp. Material comprado ou entrega: WhatsApp ou e-mail com o nome do material. Parceria e assunto detalhado: formulário ou e-mail.
            </p>

            <div className="mt-8 space-y-4">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="group flex items-start gap-4 rounded-lg border border-border dark:border-border bg-muted/60 dark:bg-card p-5 transition hover:border-primary/25 hover:bg-primary/5 dark:hover:bg-primary/15 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                  <Mail size={20} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-foreground dark:text-foreground">E-mail</span>
                  <span className="mt-1 block break-all text-base text-muted-foreground dark:text-muted-foreground group-hover:text-primary dark:group-hover:text-brand-300">{CONTACT_EMAIL}</span>
                </span>
              </a>

              <TrackedWhatsAppLink href={CONTACT_WHATSAPP_HOMEPAGE_URL} placement="contato"
                className="group flex items-start gap-4 rounded-lg border border-border dark:border-border bg-muted/60 dark:bg-card p-5 transition hover:border-primary/25 hover:bg-primary/5 dark:hover:bg-primary/15 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                  <Phone size={20} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-foreground dark:text-foreground">WhatsApp</span>
                  <span className="mt-1 block text-base text-muted-foreground dark:text-muted-foreground group-hover:text-primary dark:group-hover:text-brand-300">{CONTACT_PHONE_DISPLAY}</span>
                </span>
              </TrackedWhatsAppLink>

              <a
                href={CONTACT_LOCATION_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-4 rounded-lg border border-border dark:border-border bg-muted/60 dark:bg-card p-5 transition hover:border-primary/25 hover:bg-primary/5 dark:hover:bg-primary/15 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                  <MapPin size={20} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-foreground dark:text-foreground">Localização</span>
                  <span className="mt-1 block text-base text-muted-foreground dark:text-muted-foreground group-hover:text-primary dark:group-hover:text-brand-300">{CONTACT_LOCATION}</span>
                </span>
              </a>
            </div>
          </div>

          <ContactForm courseContext={courseContext} />
          </div>

          <div id="faq" className="mx-auto mt-16 max-w-4xl scroll-mt-24 lg:mt-20">
            <div className="mb-10 text-center">
              <p className="section-kicker mb-3">Dúvidas comuns</p>
              <h2 className="text-3xl font-bold sm:text-4xl">Perguntas frequentes</h2>
              <p className="mx-auto mt-3 max-w-2xl text-base leading-7 text-muted-foreground dark:text-muted-foreground">
                Encontre respostas rápidas antes de enviar sua mensagem.
              </p>
            </div>
            <div className="space-y-3">
              {faqItems.map((item) => (
                <details key={item.pergunta} className="group rounded-lg border border-border dark:border-border bg-muted/60 dark:bg-card px-5 py-2 shadow-sm transition open:border-primary/25 sm:px-6">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center pr-8 text-base font-semibold text-foreground dark:text-foreground outline-none transition marker:hidden focus-visible:ring-2 focus-visible:ring-primary/30 [&::-webkit-details-marker]:hidden">
                    <span className="relative block after:absolute after:right-0 after:top-1/2 after:text-2xl after:font-normal after:text-primary after:content-['+'] after:-translate-y-1/2 group-open:after:content-['−']">
                      {item.pergunta}
                    </span>
                  </summary>
                  <p className="max-w-3xl pb-3 pt-1 text-base leading-7 text-muted-foreground dark:text-muted-foreground">{item.resposta}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="on-brand bg-[#0B1F3A] px-4 py-16 sm:px-6 md:px-8 lg:px-16 lg:py-20">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-3xl font-bold text-white sm:text-4xl">Pronto para começar?</h2>
            <p className="mt-3 max-w-2xl text-lg leading-7 text-white/85">
              Faça o teste de nível gratuito, monte a mensagem da experimental ou me escreva direto. O próximo passo a gente decide junto, sem pressa e sem promessa milagrosa.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <a
              href="#mensagem"
              aria-label="Ir ao formulário de contato"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B5121B] sm:w-auto px-5 py-3 text-base font-semibold text-white transition hover:bg-[#8F0E15] focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-[#0B1F3A] active:scale-[0.98]"
            >
              Ir ao formulário
              <ArrowRight size={18} aria-hidden="true" />
            </a>
            <Link
              href="/cursos"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/80 px-5 py-3 text-base font-semibold text-white transition hover:bg-white hover:text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-[#0B1F3A] active:scale-[0.98]"
            >
              Ver cursos
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
