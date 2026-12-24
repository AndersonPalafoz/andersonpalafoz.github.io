"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight, MessageCircle, X } from "lucide-react";
import { track } from "@vercel/analytics";
import { CONTACT_WHATSAPP_TRIAL_URL } from "@/lib/contact";
import { HomepageHero } from "./homepage-hero";
import { HomepageOfferStrip } from "./homepage-offer-strip";

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`home-reveal ${className}`}>{children}</div>;
}

const lessonSteps = [
  { title: "Descubro seu nível", text: "Teste gratuito e conversa sobre seu objetivo e sua rotina." },
  { title: "Você estuda em contexto", text: "Vocabulário e gramática em situações reais, com material meu." },
  { title: "Você fala de verdade", text: "Conversa em toda aula, com correção na hora e no seu ritmo." },
];

/* Home essencial: hero, formatos, como é a aula, experimental. Sem valores. */
export function HomepageExperience({ heroTitle, heroEyebrow, heroSubtitle }: { heroTitle: string; heroEyebrow?: string; heroSubtitle?: string }) {
  const cookieConsentMissing = useSyncExternalStore(
    () => () => undefined,
    () => !document.cookie.split("; ").some((item) => item.startsWith("site-cookie-consent=")),
    () => false,
  );
  const [cookieDismissed, setCookieDismissed] = useState(false);
  const cookieVisible = cookieConsentMissing && !cookieDismissed;

  useEffect(() => {
    const elements = document.querySelectorAll(".home-reveal");
    // Fallback (B4): sem IntersectionObserver, ou se ele nunca disparar
    // no aparelho, tudo aparece — conteúdo nunca fica invisível.
    const revealAll = () => elements.forEach((element) => element.classList.add("is-visible"));
    if (!("IntersectionObserver" in window)) { revealAll(); return; }
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => entry.isIntersecting && entry.target.classList.add("is-visible")), { threshold: 0.12 });
    elements.forEach((element) => observer.observe(element));
    const fallback = window.setTimeout(revealAll, 2500);
    return () => { observer.disconnect(); window.clearTimeout(fallback); };
  }, []);

  // Aviso honesto (B5): a medição agregada não depende de aceite, então
  // não há botão "Aceitar" prometendo escolha — fechar só dispensa o aviso.
  const closeCookies = () => {
    document.cookie = `site-cookie-consent=dismissed; max-age=31536000; path=/; SameSite=Lax`;
    setCookieDismissed(true);
  };

  return (
    <div className="homepage overflow-x-clip bg-white text-[#333333] dark:bg-background dark:text-[#F3F4F6]">
      {cookieVisible && (
        <aside aria-labelledby="cookie-consent-title" className="mx-auto w-full max-w-7xl border-b border-[#E5E7EB] bg-[#FFFFFF] dark:border-[#404040] dark:bg-[#262626]">
          <div className="flex flex-col gap-1 px-5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-8 lg:px-12">
            <p id="cookie-consent-title" className="min-w-0 text-base leading-6 text-[#737373] dark:text-[#A3A3A3]">
              <span className="hidden font-black text-[#333333] dark:text-foreground sm:inline">Sua privacidade importa. </span>
              Usamos cookies essenciais para o site funcionar. Visitas e cliques públicos são medidos de forma agregada, sem cookies de publicidade — fechar este aviso só esconde o aviso.
            </p>
            <div className="flex shrink-0 items-center justify-end gap-1">
              <Link href="/politica-privacidade" className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-base font-bold text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:text-brand-300 dark:hover:bg-primary/15">Saiba mais</Link>
              <button type="button" aria-label="Fechar aviso de cookies" onClick={closeCookies} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-primary/5 hover:text-[#333333] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:hover:bg-[#262626] dark:hover:text-white" title="Fechar"><X size={16} aria-hidden="true" /></button>
              <button type="button" onClick={closeCookies} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-base font-black text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 dark:bg-[#B5121B]">Entendi</button>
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

      {/* Bloco 3 — como é a aula (ESA + progresso + Aprenda brincando) */}
      <Reveal>
        <section aria-labelledby="homepage-lesson-title" className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12">
          <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr] lg:items-end">
            <div>
              <p className="section-kicker mb-3">Aprenda brincando</p>
              <h2 id="homepage-lesson-title" className="max-w-lg text-3xl font-black tracking-tight text-[#0B1F3A] dark:text-[#F3F4F6] sm:text-4xl">
                Como é a aula
              </h2>
            </div>
            <p className="max-w-xl text-base leading-7 text-muted-foreground">História, prática guiada e conversa real — aprender brincando, com estrutura.</p>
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

          <p className="mt-6 text-base leading-7 text-muted-foreground">Progresso visível na sua área do aluno e certificado ao concluir um nível. <Link href="/sobre" onClick={() => track("homepage_cta_click", { action: "about", placement: "lesson" })} className="inline-flex min-h-11 items-center gap-1 rounded-lg font-bold text-primary underline underline-offset-4 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200">Conheça minha história <ArrowRight size={16} aria-hidden="true" /></Link></p>
        </section>
      </Reveal>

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
                Online, cerca de 30 minutos, sem compromisso: nível, objetivo e uma primeira orientação de estudo.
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
