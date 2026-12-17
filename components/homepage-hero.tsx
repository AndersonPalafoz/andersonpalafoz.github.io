"use client";

import Image from "next/image";
import Link from "next/link";
import { track } from "@vercel/analytics";
import { ArrowRight, MessageCircle } from "lucide-react";
import { CONTACT_WHATSAPP_TRIAL_URL } from "@/lib/contact";

const heroImage = "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image.png-DHzkUiPGb3OUjAUkPWCLcSA2y2n0jv.webp";

export function HomepageHero({ title }: { title: string }) {
  return (
    <section aria-labelledby="homepage-hero-title" className="bg-white px-5 py-10 dark:bg-[#1F1F1F] sm:px-8 sm:py-14 lg:px-12">
      <div className="mx-auto grid max-w-7xl items-center gap-10 min-[900px]:grid-cols-[1.05fr_0.95fr] min-[900px]:gap-14">
        <div>
          <p className="mb-5 flex items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-primary sm:text-sm">
            <span aria-hidden="true" className="h-0.5 w-8 shrink-0 bg-primary" />
            Aulas de inglês com Anderson Palafoz
          </p>
          <h1 id="homepage-hero-title" className="max-w-xl font-sans text-4xl font-black leading-[1.04] tracking-tight text-[#262626] dark:text-[#F3F4F6] sm:text-5xl min-[1280px]:text-[3.75rem]">
            {title}
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-[#737373] dark:text-[#A3A3A3] sm:text-lg sm:leading-8">
            Sou professor de inglês em Salvador. Dou aula do A1 ao B2, com material que eu mesmo escrevo, e acompanho cada aluno de perto.
          </p>
          <div className="mt-7 flex flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-center">
            <a
              href={CONTACT_WHATSAPP_TRIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("homepage_cta_click", { action: "whatsapp", placement: "hero" })}
              className="homepage-hero-primary-cta inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Agende uma aula experimental gratuita
              <MessageCircle size={17} aria-hidden="true" />
            </a>
            <Link
              href="/cursos"
              onClick={() => track("homepage_cta_click", { action: "courses", placement: "hero" })}
              className="inline-flex min-h-12 items-center gap-2 text-sm font-bold text-primary transition-colors hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200"
            >
              Ver cursos
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link
              href="/planos"
              onClick={() => track("homepage_cta_click", { action: "plans", placement: "hero" })}
              className="inline-flex min-h-12 items-center gap-2 text-sm font-bold text-primary transition-colors hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200"
            >
              Ver planos e preços
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-4 text-sm text-[#737373] dark:text-[#A3A3A3]">
            Não sabe seu nível?{" "}
            <Link
              href="/teste-de-nivel"
              onClick={() => track("homepage_cta_click", { action: "level-test", placement: "hero" })}
              className="font-bold text-primary underline underline-offset-4 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300 dark:hover:text-brand-200"
            >
              Faça o teste gratuito de nível
            </Link>
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-md min-[900px]:max-w-none">
          <div aria-hidden="true" className="absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border-2 border-primary" />
          <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-brand-950">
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
    </section>
  );
}
