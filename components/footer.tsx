import Image from "next/image";
import Link from "next/link";
import { Mail, Phone, MapPin, Facebook, Instagram, Linkedin, ArrowUpRight } from "lucide-react";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { CONTACT_WHATSAPP_HOMEPAGE_URL } from "@/lib/contact";

const navigation = [
  ["Início", "/"],
  ["Sobre", "/sobre"],
  ["Cursos", "/cursos"],
  ["Materiais", "/materiais"],
  ["Blog", "/blog"],
] as const;

const resources = [
  ["Minha Área", "/dashboard"],
  ["Contato", "/contato"],
  // Rotas públicas de suporte: <Link href="/faq" /> e <Link href="/politica-privacidade" />
  ["Perguntas frequentes", "/faq"],
  ["Política de Privacidade", "/politica-privacidade"],
] as const;

export function Footer() {
  return (
    <footer className="relative overflow-hidden bg-[#262626] text-[#F3F4F6] shadow-[0_-20px_70px_rgba(38,38,38,0.25)]">
      <div className="pointer-events-none absolute -right-32 -top-40 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.35fr_0.8fr_0.9fr_1.2fr] lg:gap-14">
          <div className="max-w-sm space-y-5">
            <Link href="/" className="footer-logo-badge inline-flex rounded-2xl border border-white/10 bg-white px-3 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5 hover:shadow-lg" aria-label="Anderson Palafoz — início">
              <Image
                src={BRAND_ASSETS.horizontal}
                alt="Anderson Palafoz — Professor de Inglês"
                width={1809}
                height={555}
                sizes="(max-width: 640px) 180px, 220px"
                quality={80}
                className="h-9 w-auto max-w-full object-contain"
              />
            </Link>
            <p className="text-sm leading-7 text-neutral-300">Ensino de inglês, materiais autorais e formação acadêmica para aprender com clareza, prática e propósito.</p>
            <div className="flex items-center gap-2 pt-1">
              <a href="https://www.facebook.com/APalafoz/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-neutral-300 transition hover:border-brand-400/50 hover:bg-primary/10 hover:text-brand-300"><Facebook size={18} /></a>
              <a href="https://instagram.com/andersonpalafoz" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-neutral-300 transition hover:border-brand-400/50 hover:bg-primary/10 hover:text-brand-300"><Instagram size={18} /></a>
              <a href="https://www.linkedin.com/in/andersonpalafoz/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-neutral-300 transition hover:border-brand-400/50 hover:bg-primary/10 hover:text-brand-300"><Linkedin size={18} /></a>
            </div>
          </div>

          <div className="rounded-2xl border border-white/5 bg-white/[0.025] p-4 sm:p-5"><h2 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-brand-300">Navegação</h2><ul className="mt-5 space-y-3">{navigation.map(([label, href]) => <li key={href}><Link href={href} className="group inline-flex items-center gap-1 text-sm text-neutral-300 transition hover:text-white">{label}<ArrowUpRight size={13} className="opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" /></Link></li>)}</ul></div>
          <div className="rounded-2xl border border-white/5 bg-white/[0.025] p-4 sm:p-5"><h2 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-brand-300">Recursos</h2><ul className="mt-5 space-y-3">{resources.map(([label, href]) => <li key={href}><Link href={href} className="group inline-flex items-center gap-1 text-sm text-neutral-300 transition hover:text-white">{label}<ArrowUpRight size={13} className="opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" /></Link></li>)}</ul></div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-6"><h2 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-brand-300">Fale comigo</h2><ul className="mt-5 space-y-4 text-sm"> <li className="flex items-start gap-3"><Mail size={18} className="mt-0.5 shrink-0 text-brand-300" /><a href="mailto:palafozanderson@gmail.com" className="break-all text-neutral-200 transition hover:text-white">palafozanderson@gmail.com</a></li><li className="flex items-start gap-3"><Phone size={18} className="mt-0.5 shrink-0 text-brand-300" /><a href={CONTACT_WHATSAPP_HOMEPAGE_URL} target="_blank" rel="noopener noreferrer" className="text-neutral-200 transition hover:text-white">(71) 9 9122-2257</a></li><li className="flex items-start gap-3"><MapPin size={18} className="mt-0.5 shrink-0 text-brand-300" /><span className="text-neutral-200">Salvador, Bahia — Brasil</span></li></ul></div>
        </div>

        <div className="mt-12 grid gap-5 border-t border-white/10 pt-7 text-center sm:grid-cols-[1fr_auto] sm:text-left"><p className="font-sans text-sm italic leading-6 text-neutral-400">“Tudo quanto fizerdes, fazei-o de todo coração, como para o Senhor.”<span className="not-italic text-neutral-500"> — Colossenses 3:23</span></p><p className="text-xs text-neutral-500 sm:text-right">© 2026 Anderson Palafoz.<br className="sm:hidden" /> Todos os direitos reservados.</p></div>
      </div>
    </footer>
  );
}
