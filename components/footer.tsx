import Image from "next/image";
import Link from "next/link";
import { Mail, Phone, MapPin, Facebook, Instagram, Linkedin, ArrowUpRight } from "lucide-react";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { CONTACT_WHATSAPP_HOMEPAGE_URL } from "@/lib/contact";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";

const navigation = [
  ["Início", "/"],
  ["Sobre", "/sobre"],
  ["Cursos", "/cursos"],
  ["Níveis A1–B2", "/niveis"],
  ["Salvador e online", "/salvador"],
  ["Planos e preços", "/planos"],
  ["Materiais", "/materiais"],
  ["Blog", "/blog"],
] as const;

const resources = [
  ["Minha Área", "/dashboard"],
  ["Contato", "/contato"],
  // Rotas públicas de suporte: <Link href="/faq" /> e <Link href="/politica-privacidade" />
  ["Perguntas frequentes", "/faq"],
  ["Teste de nível gratuito", "/teste-de-nivel"],
  ["Verificar certificado", "/verificar"],
  ["Política de Privacidade", "/politica-privacidade"],
  ["Termos e condições", "/termos"],
] as const;

export function Footer() {
  return (
    <footer className="relative overflow-hidden border-t-4 border-[#B5121B] bg-white text-[#262626] dark:bg-[#262626] dark:text-[#F3F4F6]">
      <div className="relative mx-auto w-full max-w-7xl px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
        <div className="grid min-w-0 grid-cols-2 gap-4 sm:gap-8 lg:grid-cols-[1.35fr_0.8fr_0.9fr_1.2fr] lg:gap-10 xl:gap-14">
          <div className="col-span-2 max-w-sm space-y-5 lg:col-span-1">
            <Link href="/" className="brand-logo inline-flex px-2.5 py-2" aria-label="Anderson Palafoz — início">
              <Image
                src={BRAND_ASSETS.horizontal}
                alt=""
                width={1024}
                height={335}
                sizes="(max-width: 639px) 168px, 196px"
                quality={100}
                className="h-auto w-[168px] max-w-full object-contain sm:w-[196px] dark:hidden"
              />
              <Image
                src={BRAND_ASSETS.horizontalOutline}
                alt=""
                aria-hidden="true"
                width={1024}
                height={335}
                sizes="(max-width: 639px) 168px, 196px"
                quality={100}
                className="hidden h-auto w-[168px] max-w-full object-contain sm:w-[196px] dark:block"
              />
            </Link>
            <p className="text-base leading-7 text-neutral-700 dark:text-neutral-300">Sou professor de inglês em Salvador. Escrevo meus próprios materiais e dou aula do A1 ao B2, com acompanhamento de perto.</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a href="https://www.facebook.com/APalafoz/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="inline-flex min-h-11 items-center justify-center gap-2 px-3 text-base font-bold rounded-lg border border-neutral-300 text-neutral-700 transition hover:border-brand-400 hover:bg-primary/10 hover:text-brand-700 dark:border-white/10 dark:text-neutral-300"><Facebook size={18} />Facebook</a>
              <a href="https://instagram.com/andersonpalafoz" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="inline-flex min-h-11 items-center justify-center gap-2 px-3 text-base font-bold rounded-lg border border-neutral-300 text-neutral-700 transition hover:border-brand-400 hover:bg-primary/10 hover:text-brand-700 dark:border-white/10 dark:text-neutral-300"><Instagram size={18} />Instagram</a><a href="https://www.threads.net/@andersonpalafoz" target="_blank" rel="noopener noreferrer" aria-label="Threads" className="inline-flex min-h-11 items-center justify-center gap-2 px-3 text-base font-bold rounded-lg border border-neutral-300 text-neutral-700 transition hover:border-brand-400 hover:bg-primary/10 hover:text-brand-700 dark:border-white/10 dark:text-neutral-300">Threads</a>
              <a href="https://www.linkedin.com/in/andersonpalafoz/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="inline-flex min-h-11 items-center justify-center gap-2 px-3 text-base font-bold rounded-lg border border-neutral-300 text-neutral-700 transition hover:border-brand-400 hover:bg-primary/10 hover:text-brand-700 dark:border-white/10 dark:text-neutral-300"><Linkedin size={18} /></a>
            </div>
          </div>

          <div className="min-w-0 rounded-r-lg border-l-2 border-[#B5121B]/30 bg-neutral-50/70 p-4 dark:bg-white/[0.04] sm:p-5"><h2 className="font-sans text-base font-bold uppercase tracking-[0.08em] text-brand-700 dark:text-brand-300">Navegação</h2><ul className="mt-3 space-y-1">{navigation.map(([label, href]) => <li key={href}><Link href={href} className="group flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-1 text-base text-neutral-700 transition hover:bg-white hover:text-[#B5121B] dark:text-neutral-300 dark:hover:bg-white/[0.06] dark:hover:text-white">{label}<ArrowUpRight size={13} className="shrink-0 opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" /></Link></li>)}</ul></div>
          <div className="min-w-0 rounded-r-lg border-l-2 border-[#B5121B]/30 bg-neutral-50/70 p-4 dark:bg-white/[0.04] sm:p-5"><h2 className="font-sans text-base font-bold uppercase tracking-[0.08em] text-brand-700 dark:text-brand-300">Recursos</h2><ul className="mt-3 space-y-1">{resources.map(([label, href]) => <li key={href}><Link href={href} className="group flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-1 text-base text-neutral-700 transition hover:bg-white hover:text-[#B5121B] dark:text-neutral-300 dark:hover:bg-white/[0.06] dark:hover:text-white">{label}<ArrowUpRight size={13} className="shrink-0 opacity-60 transition group-hover:translate-x-0.5 group-hover:opacity-100" /></Link></li>)}</ul></div>
          <div className="col-span-2 min-w-0 rounded-r-lg border-l-2 border-[#B5121B]/30 bg-neutral-50/70 p-4 dark:bg-white/[0.04] sm:p-5 lg:col-span-1"><h2 className="font-sans text-base font-bold uppercase tracking-[0.08em] text-brand-700 dark:text-brand-300">Fale comigo</h2><ul className="mt-3 space-y-1 text-base"> <li className="flex min-h-11 min-w-0 items-center gap-3"><Mail size={18} className="shrink-0 text-brand-700 dark:text-brand-300" /><a href="mailto:palafozanderson@gmail.com" className="min-w-0 break-words py-2 text-neutral-800 transition hover:text-[#B5121B] dark:text-neutral-200 dark:hover:text-white">palafozanderson@gmail.com</a></li><li className="flex min-h-11 min-w-0 items-center gap-3"><Phone size={18} className="shrink-0 text-brand-700 dark:text-brand-300" /><TrackedWhatsAppLink href={CONTACT_WHATSAPP_HOMEPAGE_URL} placement="footer" className="py-2 text-neutral-800 transition hover:text-[#B5121B] dark:text-neutral-200 dark:hover:text-white">(71) 9 9122-2257</TrackedWhatsAppLink></li><li className="flex min-h-11 min-w-0 items-center gap-3"><MapPin size={18} className="shrink-0 text-brand-700 dark:text-brand-300" /><span className="min-w-0 py-2 text-neutral-800 dark:text-neutral-200">Salvador, Bahia — Brasil</span></li></ul></div>
        </div>

        <div className="mt-10 grid min-w-0 gap-4 border-t border-neutral-200 pt-7 text-center dark:border-white/10 lg:grid-cols-[minmax(0,1fr)_auto] lg:text-left"><p className="font-sans text-base italic leading-7 text-neutral-700 dark:text-neutral-400">“Tudo quanto fizerdes, fazei-o de todo coração, como para o Senhor.”<span className="not-italic text-neutral-600 dark:text-neutral-400"> — Colossenses 3:23</span></p><p className="text-base text-neutral-600 dark:text-neutral-400 lg:text-right">© 2026 Anderson Palafoz.<br className="sm:hidden" /> Todos os direitos reservados.</p></div>
      </div>
    </footer>
  );
}
