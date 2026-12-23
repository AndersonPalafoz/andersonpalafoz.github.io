"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight, MessageCircle, X } from "lucide-react";
import { track } from "@vercel/analytics";
import { CONTACT_PHONE_DISPLAY, CONTACT_WHATSAPP_TRIAL_URL } from "@/lib/contact";
import { HomepageHero } from "./homepage-hero";
import { HomepageOfferStrip } from "./homepage-offer-strip";

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`home-reveal ${className}`}>{children}</div>;
}

const lessonSteps = [
  {
    title: "Descubro seu nível",
    text: "Antes de começar, a gente identifica onde você está: teste de nível gratuito, conversa sobre o seu objetivo e a sua rotina.",
  },
  {
    title: "Você aquece e estuda em contexto",
    text: "Cada aula começa com um aquecimento e depois estuda vocabulário e gramática dentro de situações reais, com material que eu mesmo escrevo — nada de lista solta para decorar.",
  },
  {
    title: "Você usa o inglês falando",
    text: "A aula termina com conversa de verdade: falar, ouvir e escrever no seu ritmo, com a minha correção na hora.",
  },
];

/*
 * Home enxuta em 5 blocos:
 * 1) hero + credibilidade em uma linha (HomepageHero)
 * 2) formatos de aula sem valores (HomepageOfferStrip)
 * 3) como é a aula — ESA + progresso + "Aprenda brincando" fundidos
 * 4) materiais (capas) + blog (children, vindo do servidor)
 * 5) aula experimental em faixa vermelha
 */
export function HomepageExperience({ heroTitle, heroEyebrow, heroSubtitle, children }: { heroTitle: string; heroEyebrow?: string; heroSubtitle?: string; children?: ReactNode }) {
  const cookieConsentMissing = useSyncExternalStore(
    () => () => undefined,
    () => !document.cookie.split("; ").some((item) => item.startsWith("site-cookie-consent=")),
    () => false,
  );
  const [cookieDismissed, setCookieDismissed] = useState(false);
  const cookieVisible = cookieConsentMissing && !cookieDismissed;

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => entry.isIntersecting && entry.target.classList.add("is-visible")), { threshold: 0.12 });
    document.querySelectorAll(".home-reveal").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  const closeCookies = (value: "accepted" | "dismissed") => {
    document.cookie = `site-cookie-consent=${value}; max-age=31536000; path=/; SameSite=Lax`;
    setCookieDismissed(true);
  };

  return (
    <div className="homepage overflow-x-clip bg-white text-[#333333] dark:bg-background dark:text-[#F3F4F6]">
      {cookieVisible && (
        <aside aria-labelledby="cookie-consent-title" className="mx-auto w-full max-w-7xl border-b border-[#E5E7EB] bg-[#FFFFFF] dark:border-[#404040] dark:bg-[#262626]">
          <div className="flex flex-col gap-1 px-5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-8 lg:px-12">
            <p id="cookie-consent-title" className="min-w-0 text-base leading-6 text-[#737373] dark:text-[#A3A3A3]">
              <span className="hidden font-black text-[#333333] dark:text-foreground sm:inline">Sua privacidade importa. </span>
              Usamos cookies essenciais; visitas e cliques públicos são medidos de forma agregada.
            </p>
            <div className="flex shrink-0 items-center justify-end gap-1">
              <Link href="/politica-privacidade" className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-base font-bold text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:text-brand-300 dark:hover:bg-primary/15">Saiba mais</Link>
              <button type="button" aria-label="Fechar aviso de cookies" onClick={() => closeCookies("dismissed")} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-primary/5 hover:text-[#333333] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:hover:bg-[#262626] dark:hover:text-white" title="Fechar"><X size={16} aria-hidden="true" /></button>
              <button type="button" onClick={() => closeCookies("accepted")} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-base font-black text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:bg-[#B5121B]">Aceitar</button>
            </div>
          </div>
        </aside>
      )}

      {/* Bloco 1 — hero + credibilidade */}
      <HomepageHero title={heroTitle} eyebrow={heroEyebrow} subtitle={heroSubtitle} />

      {/* Bloco 2 — formatos, sem valores na home */}
      <Reveal>
        <HomepageOfferStrip />
      </Reveal>

      <section aria-labelledby="homepage-objectives-title" className="mx-auto max-w-7xl px-5 pt-14 sm:px-8 lg:px-12">
        <div className="grid gap-6 border-t-2 border-primary pt-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
          <div>
            <p className="section-kicker mb-3">Por onde começar</p>
            <h2 id="homepage-objectives-title" className="text-3xl font-black tracking-tight text-[#0B1F3A] dark:text-[#F3F4F6] sm:text-4xl">Para qual objetivo?</h2>
            <p className="mt-3 max-w-md text-base leading-7 text-muted-foreground">Escolha o caminho mais parecido com o seu momento. A aula experimental ajuda a confirmar o nível e o formato.</p>
          </div>
          <ul className="divide-y divide-border border-y border-border">
            {[
              ["Trabalho e entrevista", "/objetivos/trabalho-e-entrevista", "Apresentar-se, responder perguntas e falar do seu trabalho sem travar."],
              ["Viagem e conversação", "/objetivos/viagem-e-conversacao", "Pedir informação, resolver imprevisto e conversar com quem você encontrar."],
              ["Jovens e reforço escolar", "/objetivos/jovens-e-reforco-escolar", "Acompanhar a escola e ganhar confiança para falar, não só para a prova."],
              ["Começar do zero", "/objetivos/comecar-do-zero", "Primeiras frases úteis desde a primeira aula, sem vergonha de errar."],
            ].map(([label, href, detail]) => (
              <li key={href}>
                <Link href={href} onClick={() => track("homepage_cta_click", { action: "objective", placement: label })} className="group flex min-h-14 items-center justify-between gap-4 rounded-lg py-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <span className="min-w-0">
                    <span className="block text-lg font-black text-[#0B1F3A] transition group-hover:text-primary dark:text-[#F3F4F6] dark:group-hover:text-brand-300">{label}</span>
                    <span className="mt-0.5 block text-base leading-6 text-muted-foreground">{detail}</span>
                  </span>
                  <ArrowRight size={19} aria-hidden="true" className="shrink-0 text-primary transition group-hover:translate-x-1 dark:text-brand-300" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-5 text-base leading-7 text-muted-foreground">
          Também há páginas próprias para <Link href="/salvador" className="inline-flex min-h-11 items-center rounded-lg font-bold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300">aulas em Salvador e online</Link> e para entender os <Link href="/niveis" className="inline-flex min-h-11 items-center rounded-lg font-bold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300">níveis A1–B2</Link>.
        </p>
      </section>

      {/* Bloco 3 — como é a aula (ESA + progresso + Aprenda brincando) */}
      <Reveal>
        <section aria-labelledby="homepage-lesson-title" className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12">
          <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr] lg:items-end">
            <div>
              <p className="section-kicker mb-3">Aprenda brincando</p>
              <h2 id="homepage-lesson-title" className="max-w-lg text-3xl font-black tracking-tight text-[#0B1F3A] dark:text-[#F3F4F6] sm:text-4xl">
                Como é a aula
              </h2>
            </div>
            <p className="max-w-xl text-base leading-7 text-muted-foreground">
              Você fala inglês em toda aula, não só estuda regra. História, prática guiada e conversa real fazem o inglês acontecer sem peso, do A1 ao B2 — com estrutura e objetivo, não só diversão.
            </p>
          </div>

          <ol className="mt-9 max-w-3xl divide-y divide-border border-y border-border">
            {lessonSteps.map((step, index) => (
              <li key={step.title} className="flex items-start gap-5 py-6">
                <span className="text-2xl font-semibold text-primary dark:text-brand-300">0{index + 1}</span>
                <span>
                  <span className="block text-lg font-black text-[#0B1F3A] dark:text-[#F3F4F6]">{step.title}</span>
                  <span className="mt-1 block text-base leading-7 text-muted-foreground">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>

          <p className="mt-6 max-w-3xl text-base leading-7 text-muted-foreground">
            <strong className="font-black text-foreground">Seu progresso, sempre visível.</strong>{" "}
            Depois da matrícula e da liberação do acesso, sua área do aluno mostra nível, andamento das atividades, áudios e tarefas da aula e a próxima aula — sem aplicativo novo para baixar. Ao concluir um nível do meu curso, você recebe um certificado de conclusão com o nível alcançado (não é certificação oficial de proficiência).{" "}
            <Link
              href="/sobre"
              onClick={() => track("homepage_cta_click", { action: "about", placement: "lesson" })}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg font-bold text-primary underline underline-offset-4 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200"
            >
              Conheça minha história <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </p>
        </section>
      </Reveal>

      {/* Bloco 4 — materiais (capas) + blog */}
      {children}

      {/* Bloco 5 — aula experimental */}
      <Reveal>
        <section aria-labelledby="homepage-trial-title" className="on-brand bg-[#B5121B] text-white">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-12 text-white sm:px-8 lg:grid-cols-[1fr_auto] lg:px-12">
            <div>
              <p className="mb-3 text-base font-black uppercase tracking-[0.12em] text-white">Aula experimental gratuita</p>
              <h2 id="homepage-trial-title" className="max-w-2xl text-3xl font-black tracking-tight sm:text-4xl">
                Experimente uma aula antes de decidir.
              </h2>
              <p className="mt-4 max-w-xl text-base leading-7 text-white">
                Uma conversa online de cerca de 30 minutos, pelo WhatsApp ({CONTACT_PHONE_DISPLAY}) ou Google Meet, sem compromisso: a gente identifica seu nível, conversa sobre seus objetivos e você já sai com uma primeira orientação de estudo. Quer ser meu aluno? Fale comigo!
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <a
                href={CONTACT_WHATSAPP_TRIAL_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("homepage_cta_click", { action: "trial", placement: "trial-section" })}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-white px-6 text-base font-black text-primary transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600"
              >
                Agendar aula experimental <MessageCircle size={17} aria-hidden="true" />
              </a>
              <Link
                href="/contato"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white px-6 text-base font-black text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-600"
              >
                Falar comigo <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
