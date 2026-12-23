"use client";

import Image from "next/image";
import Link from "next/link";
import { track } from "@vercel/analytics";
import { ArrowRight, MessageCircle } from "lucide-react";
import { CONTACT_WHATSAPP_TRIAL_URL } from "@/lib/contact";
import { HomepageCredibilityStrip } from "./homepage-credibility-strip";

const heroImage = "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image.png-DHzkUiPGb3OUjAUkPWCLcSA2y2n0jv.webp";

export function HomepageHero({ title, eyebrow = "Aulas de inglês com Anderson Palafoz", subtitle = "Sou professor de inglês em Salvador. Dou aula do A1 ao B2, com material que eu mesmo escrevo, e acompanho cada aluno de perto." }: { title: string; eyebrow?: string; subtitle?: string }) {
  return (
    <section aria-labelledby="homepage-hero-title" className="bg-white dark:bg-[#1F1F1F]">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-10 sm:px-8 sm:py-14 min-[900px]:grid-cols-[1.05fr_0.95fr] min-[900px]:gap-14 lg:px-12">
        <div>
          <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-primary dark:text-brand-300">
            <span aria-hidden="true" className="h-0.5 w-8 shrink-0 bg-primary" />
            {eyebrow}
          </p>
          <h1 id="homepage-hero-title" className="max-w-xl font-sans text-4xl font-black leading-[1.04] tracking-tight text-[#262626] dark:text-[#F3F4F6] sm:text-5xl min-[1280px]:text-[3.75rem]">
            {title}
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-[#737373] dark:text-[#A3A3A3] sm:text-lg sm:leading-8">
            {subtitle}
          </p>
          <div className="mt-7 flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <a
              href={CONTACT_WHATSAPP_TRIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("homepage_cta_click", { action: "whatsapp", placement: "hero" })}
              className="homepage-hero-primary-cta inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-bold text-white shadow-sm transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Agende uma aula experimental gratuita
              <MessageCircle size={17} aria-hidden="true" />
            </a>
            <Link
              href="/planos"
              onClick={() => track("homepage_cta_click", { action: "plans", placement: "hero" })}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-primary px-6 text-base font-bold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-brand-300 dark:text-brand-300 dark:hover:bg-primary/15 dark:hover:text-brand-200"
            >
              Ver planos e preços
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <nav aria-label="Objetivos de estudo" className="mt-6">
            <p className="text-base font-bold text-[#262626] dark:text-[#F3F4F6]">Para qual objetivo?</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {[
                { label: "Trabalho e entrevista", href: "/objetivos/trabalho-e-entrevista" },
                { label: "Viagem e conversação", href: "/objetivos/viagem-e-conversacao" },
                { label: "Jovens e reforço escolar", href: "/objetivos/jovens-e-reforco-escolar" },
                { label: "Começar do zero", href: "/objetivos/comecar-do-zero" },
              ].map((objective) => (
                <li key={objective.label}>
                  <Link
                    href={objective.href}
                    onClick={() => track("homepage_cta_click", { action: "objective", placement: objective.label })}
                    className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-base font-bold text-foreground transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:hover:border-brand-300 dark:hover:text-brand-300"
                  >
                    {objective.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="mt-4 text-base text-[#737373] dark:text-[#A3A3A3]">
            Não sabe seu nível?{" "}
            <Link
              href="/teste-de-nivel"
              onClick={() => track("homepage_cta_click", { action: "level-test", placement: "hero" })}
              className="font-bold text-primary underline underline-offset-4 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200"
            >
              Faça o teste gratuito de nível
            </Link>
            {" · "}
            <Link
              href="/niveis"
              onClick={() => track("homepage_cta_click", { action: "levels", placement: "hero" })}
              className="font-bold text-primary underline underline-offset-4 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200"
            >
              Entenda os níveis A1–B2
            </Link>
            {" · "}
            <Link
              href="/salvador"
              onClick={() => track("homepage_cta_click", { action: "salvador", placement: "hero" })}
              className="font-bold text-primary underline underline-offset-4 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200"
            >
              Presencial em Salvador e online
            </Link>
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-md min-[900px]:max-w-none">
          <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3 rounded-lg border-2 border-primary" />
          <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-brand-950">
            <Image
              src={heroImage}
              alt="Fotografia pessoal de Anderson Palafoz, sorrindo e usando terno azul-marinho"
              fill
              sizes="(max-width: 520px) calc(100vw - 40px), (max-width: 899px) 448px, 580px"
              preload
              className="object-cover object-[75%_center]"
            />
          </div>
        </div>
      </div>
      <HomepageCredibilityStrip />
    </section>
  );
}
