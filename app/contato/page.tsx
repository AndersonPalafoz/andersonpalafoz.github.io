import React from "react";
import { publicMetadata } from "@/lib/seo";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CircleHelp,
  Clock3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { ContactForm } from "@/components/contact-form";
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
    <div className="w-full bg-white text-foreground dark:bg-background dark:text-foreground">
      <section className="public-hero px-4 py-10 sm:px-6 sm:py-12 md:px-8 lg:px-16 lg:py-14">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <PageHeader
            kicker="Contato"
            title="Fala comigo"
            lede="Sou Anderson Palafoz, professor de inglês. Escolha o caminho mais rápido: experimental gratuita, WhatsApp ou mensagem curta. Quem responde sou eu."
            actions={
              <>
                <a href="/aula-experimental" className="btn-primary min-h-12 w-full sm:w-auto">
                  <CalendarCheck2 size={18} aria-hidden="true" /> Experimental gratuita
                </a>
                <TrackedWhatsAppLink href={CONTACT_WHATSAPP_HOMEPAGE_URL} placement="contato" className="btn-secondary min-h-12 w-full sm:w-auto">
                  <Phone size={18} aria-hidden="true" /> WhatsApp {CONTACT_PHONE_DISPLAY}
                </TrackedWhatsAppLink>
              </>
            }
          />
          <div className="grid gap-3" aria-label="Caminhos de contato">
            {[
              { icon: CalendarCheck2, title: "Quero começar", text: "Experimental online gratuita, cerca de 30 minutos.", href: "/aula-experimental" },
              { icon: MessageCircle, title: "Dúvida rápida", text: "WhatsApp direto comigo, sem robô.", href: CONTACT_WHATSAPP_HOMEPAGE_URL },
              { icon: CircleHelp, title: "Preço ou regra", text: "Veja as perguntas frequentes antes de escrever.", href: "/faq" },
            ].map(({ icon: Icon, title, text, href }) => (
              <a key={title} href={href} className="surface-card interactive-card group flex items-center gap-4 p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-lg font-black text-foreground">{title}</span>
                  <span className="mt-1 block text-base leading-6 text-muted-foreground">{text}</span>
                </span>
                <ArrowRight className="ml-auto shrink-0 text-primary transition-transform group-hover:translate-x-1 dark:text-brand-300" size={19} aria-hidden="true" />
              </a>
            ))}
            <p className="flex items-center gap-2 px-1 text-base font-semibold text-muted-foreground">
              <Clock3 size={18} className="shrink-0 text-primary dark:text-brand-300" aria-hidden="true" />
              Respondo normalmente em até 24 horas úteis.
            </p>
          </div>
        </div>
      </section>

      <section id="mensagem" className="scroll-mt-24 bg-background px-4 py-10 sm:px-6 sm:py-12 md:px-8 lg:px-16 lg:py-14">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:items-start">
          <div className="lg:sticky lg:top-28">
            <p className="section-kicker mb-3">Outro assunto</p>
            <h2 className="text-3xl font-bold leading-tight sm:text-4xl">Mensagem curta</h2>
            <p className="mt-3 max-w-md text-base leading-7 text-muted-foreground">
              Material, parceria ou dúvida detalhada. Para aula, o WhatsApp é mais rápido.
            </p>
            <div className="mt-6 space-y-3">
              <a href={`mailto:${CONTACT_EMAIL}`} className="surface-card interactive-card flex items-center gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <Mail className="shrink-0 text-primary dark:text-brand-300" size={21} aria-hidden="true" />
                <span className="min-w-0"><span className="block font-black">E-mail</span><span className="block break-all text-base text-muted-foreground">{CONTACT_EMAIL}</span></span>
              </a>
              <TrackedWhatsAppLink href={CONTACT_WHATSAPP_HOMEPAGE_URL} placement="contato" className="surface-card interactive-card flex items-center gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <Phone className="shrink-0 text-primary dark:text-brand-300" size={21} aria-hidden="true" />
                <span><span className="block font-black">WhatsApp</span><span className="block text-base text-muted-foreground">{CONTACT_PHONE_DISPLAY}</span></span>
              </TrackedWhatsAppLink>
              <a href={CONTACT_LOCATION_URL} target="_blank" rel="noopener noreferrer" className="surface-card interactive-card flex items-center gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <MapPin className="shrink-0 text-primary dark:text-brand-300" size={21} aria-hidden="true" />
                <span><span className="block font-black">Localização</span><span className="block text-base text-muted-foreground">{CONTACT_LOCATION}</span></span>
              </a>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/faq" className="btn-secondary min-h-12">Perguntas frequentes</Link>
              <Link href="/cursos" className="btn-secondary min-h-12">Ver cursos</Link>
              <a href="#mensagem" aria-label="Ir ao formulário de contato" className="inline-flex min-h-12 items-center font-bold text-primary underline-offset-4 hover:underline dark:text-brand-300">
                Ir ao formulário
              </a>
            </div>
          </div>
          <ContactForm courseContext={courseContext} />
        </div>
      </section>
    </div>
  );
}
