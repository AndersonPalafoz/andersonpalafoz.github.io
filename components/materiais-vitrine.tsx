import Image from "next/image";
import Link from "next/link";
import { Download, MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/contact";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import { PAYMENT_LINK_NOTA } from "@/lib/payment-links-vitrine";
import { SuperAdminMaterialPreviewButton } from "@/components/superadmin-material-preview-button";
import {
  MATERIAIS_VITRINE,
  type MaterialVitrineItem,
} from "@/lib/materiais-vitrine-catalogo";

// O catálogo e a mescla banco→vitrine vivem em
// lib/materiais-vitrine-catalogo.ts (fonte única, sem React, usável no
// servidor, na API e no seed). Reexportados aqui para os imports atuais.
export {
  MATERIAIS_VITRINE,
  TOTAL_MATERIAIS_VITRINE,
  CATEGORIAS_MATERIAIS_VITRINE,
  NIVEIS_MATERIAIS_VITRINE,
  filtrarMateriaisVitrine,
  mesclarCatalogoComBanco,
  categoriasMateriaisVitrine,
  niveisMateriaisVitrine,
  type MaterialVitrineItem,
} from "@/lib/materiais-vitrine-catalogo";

export function MateriaisVitrine({ items = MATERIAIS_VITRINE }: { items?: MaterialVitrineItem[] } = {}) {
  return (
    <section className="py-16 px-4 md:px-8 lg:px-16">
      <div className="max-w-7xl mx-auto w-full">
        <h2 className="text-3xl font-bold text-[#0B1F3A] dark:text-foreground">Materiais em destaque</h2>
        <p className="mt-2 max-w-3xl text-base leading-7 text-muted-foreground dark:text-muted-foreground">
          Material que eu mesmo escrevo para os meus alunos, incluindo os guias de gramática em PDF. Use o filtro de categoria acima para ver só guias de gramática, workbooks, guias práticos ou carreira e trabalho. Os gratuitos você baixa agora, inteiros e sem cadastro. Nos pagos, o preço está no cartão: me chama no WhatsApp para comprar que eu te passo o link de pagamento e envio o PDF para o seu e-mail após a confirmação. Quer amostra ou combo? Também é por lá.
        </p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => (
            <article key={m.titulo} className="surface-card flex flex-col overflow-hidden">
              <Image src={m.capa} alt={`Capa de ${m.titulo}`} width={1200} height={400} sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px" className="aspect-[3/1] w-full object-cover" loading="lazy" />
              <div className="flex flex-1 flex-col p-6">
              <span className="text-base font-bold uppercase text-primary">
                {m.categoria} · {m.nivel} · {m.paginas} páginas · PDF{m.tamanhoArquivo ? ` · ${m.tamanhoArquivo}` : ""}
              </span>
              <h3 className="mt-2 break-words text-lg font-bold leading-snug"><Link href={`/materiais/vitrine/${m.slug}`} className="inline-flex min-h-11 items-center hover:text-primary hover:underline dark:hover:text-brand-300">{m.titulo}</Link></h3>
              <p className="mt-2 text-base leading-7 text-muted-foreground dark:text-muted-foreground">{m.descricao}</p>
              <p className="mt-2 flex-1 text-base font-semibold text-foreground">{m.uso}</p>
              <p className="mt-4 text-xl font-bold text-[#0B1F3A] dark:text-foreground">{m.preco ?? "Gratuito"}</p>
              {m.preco ? (
                <TrackedWhatsAppLink
                  placement="materiais-vitrine"
                  action="comprar"
                  href={buildWhatsAppUrl(`Olá, Anderson!\n\nQuero comprar "${m.titulo}" (${m.preco}). Pode me passar o link de pagamento?`)}
                  className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-2.5 text-base font-semibold text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
                >
                  <MessageCircle size={16} aria-hidden="true" /> Pedir pelo WhatsApp
                </TrackedWhatsAppLink>
              ) : (
                <a
                  href={`/api/materiais-vitrine/${m.slug}/download`}
                  download
                  aria-label={`Baixar grátis: ${m.titulo} (PDF${m.tamanhoArquivo ? `, ${m.tamanhoArquivo}` : ""})`}
                  className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-2.5 text-base font-semibold text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
                >
                  <Download size={16} aria-hidden="true" /> Baixar grátis{m.tamanhoArquivo ? ` (${m.tamanhoArquivo})` : ""}
                </a>
              )}
              {m.preco ? <p className="mt-2 text-base leading-6 text-muted-foreground dark:text-muted-foreground">{PAYMENT_LINK_NOTA}</p> : null}
              {m.preco && m.slug ? <SuperAdminMaterialPreviewButton slug={m.slug} /> : null}
              {m.preco ? (
                <TrackedWhatsAppLink placement="materiais-vitrine" action="amostra" href={buildWhatsAppUrl(`Olá, Anderson!\n\nQuero ver uma amostra de "${m.titulo}" e saber se há combo dos workbooks.`)} className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#0B1F3A]/30 px-5 py-2.5 text-base font-semibold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A] focus-visible:ring-offset-2 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground"><MessageCircle size={16} aria-hidden="true" /> Pedir amostra ou combo</TrackedWhatsAppLink>
              ) : (
                <TrackedWhatsAppLink placement="materiais-vitrine" action="proximos-materiais" href={buildWhatsAppUrl(`Olá, Anderson!\n\nBaixei "${m.titulo}" e quero receber dicas e próximos materiais.`)} className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#0B1F3A]/30 px-5 py-2.5 text-base font-semibold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A] focus-visible:ring-offset-2 dark:border-border dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground"><MessageCircle size={16} aria-hidden="true" /> Receber próximos materiais</TrackedWhatsAppLink>
              )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
