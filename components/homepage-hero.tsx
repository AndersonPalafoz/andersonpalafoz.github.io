"use client";

import Image from "next/image";
import Link from "next/link";
import { track } from "@vercel/analytics";
import { ArrowRight, BookOpen, MessageCircle } from "lucide-react";
import { CONTACT_WHATSAPP_HOMEPAGE_URL } from "@/lib/contact";

const heroImage = "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image.png-DHzkUiPGb3OUjAUkPWCLcSA2y2n0jv.webp";

export function HomepageHero({ title }: { title: string }) {
  return (
    <section aria-labelledby="homepage-hero-title" className="paper-texture bg-[#FAF6EE] px-5 py-6 dark:bg-[#211812] sm:px-8 sm:py-8 lg:px-12">
      <div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#3B2A18] via-[#4A3016] to-[#6B4423] text-[#FBF3E4] shadow-[0_30px_70px_rgba(59,42,24,0.35)] ring-1 ring-amber-200/20">
        <div className="grid min-[900px]:min-h-[450px] min-[900px]:grid-cols-[0.92fr_1.08fr]">
          <div className="order-2 flex flex-col items-start justify-center px-6 py-9 sm:px-10 sm:py-11 min-[900px]:order-1 min-[900px]:px-12 min-[900px]:py-8">
            <p className="mb-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-200 sm:text-sm">
              <BookOpen size={16} aria-hidden="true" />
              Capítulo 1 · Aulas de inglês com Anderson Palafoz
            </p>
            <span aria-hidden="true" className="story-rule mb-6 w-24" />
            <h1 id="homepage-hero-title" className="max-w-xl font-display text-4xl font-semibold leading-[1.06] tracking-tight text-[#FBF3E4] sm:text-5xl min-[900px]:text-[2.5rem] min-[1280px]:text-[3.75rem]">
              {title}
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-amber-100/85 sm:text-lg sm:leading-8">
              Aulas e materiais autorais com orientação direta, conectados aos seus objetivos e à sua rotina.
            </p>
            <div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <a
                href={CONTACT_WHATSAPP_HOMEPAGE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("homepage_cta_click", { action: "whatsapp", placement: "hero" })}
                className="homepage-hero-primary-cta inline-flex min-h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#E8A33D] px-5 text-sm font-bold text-[#3B2A18] shadow-[0_10px_25px_rgba(0,0,0,0.25)] transition-colors hover:bg-[#F2B45A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8A33D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#3B2A18]"
              >
                Fale no WhatsApp
                <MessageCircle size={17} aria-hidden="true" />
              </a>
              <Link
                href="/cursos"
                onClick={() => track("homepage_cta_click", { action: "courses", placement: "hero" })}
                className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#FBF3E4]/40 px-5 text-sm font-bold text-[#FBF3E4] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8A33D] focus-visible:ring-offset-2 focus-visible:ring-offset-[#3B2A18]"
              >
                Ver cursos
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="relative order-1 aspect-[16/9] overflow-hidden bg-[#2A1E12] min-[900px]:order-2 min-[900px]:aspect-auto min-[900px]:min-h-[450px]">
            <Image
              src={heroImage}
              alt="Fotografia pessoal de Anderson Palafoz, sorrindo e usando terno azul-marinho"
              fill
              sizes="(max-width: 899px) 100vw, 58vw"
              preload
              className="object-cover object-[75%_center]"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#3B2A18]/45 via-transparent to-transparent" />
            <div aria-hidden="true" className="absolute inset-0 ring-1 ring-inset ring-amber-200/20" />
          </div>
        </div>
      </div>
    </section>
  );
}
