import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, MessageCircle } from "lucide-react";
import { MATERIAIS_VITRINE, mesclarCatalogoComBanco, type MaterialVitrineItem } from "@/lib/materiais-vitrine-catalogo";
import { db } from "@/lib/db";
import { materials } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { TrackedWhatsAppLink } from "@/components/tracked-whatsapp-link";
import { buildWhatsAppUrl } from "@/lib/contact";
import { publicMetadata } from "@/lib/seo";
import { PAYMENT_LINK_NOTA } from "@/lib/payment-links-vitrine";

/**
 * Página própria de cada material da vitrine (B10): URL compartilhável e
 * indexável, a partir do mesmo catálogo dos cartões. Fonte única: se o
 * item já está na tabela `materials` (seed aplicado), categoria, nível,
 * descrição, preço e visibilidade vêm do banco; sem linha — ou com o
 * banco indisponível — vale o catálogo do site. Gratuito baixa direto
 * (com tamanho do PDF — B9); pago pede pelo WhatsApp, como no cartão.
 * Nenhum preço novo: só o que já está na vitrine.
 */
export const dynamic = "force-dynamic";

async function materialDaVitrine(slug: string): Promise<MaterialVitrineItem | null> {
  const catalogo = MATERIAIS_VITRINE.find((item) => item.slug === slug);
  if (!catalogo) return null;
  try {
    const [linha] = await db
      .select({
        id: materials.id,
        title: materials.title,
        description: materials.description,
        category: materials.category,
        level: materials.level,
        fileUrl: materials.fileUrl,
        price: materials.price,
        isPublic: materials.isPublic,
        audience: materials.audience,
        kind: materials.kind,
        deletedAt: materials.deletedAt,
      })
      .from(materials)
      .where(eq(materials.title, catalogo.titulo))
      .limit(1);
    if (!linha) return { ...catalogo, fonte: "catalogo", materialId: null };
    // Despublicado/na lixeira/material do professor: some também daqui.
    return mesclarCatalogoComBanco([linha]).find((item) => item.slug === slug) ?? null;
  } catch (error) {
    console.error("MaterialVitrinePage: falha ao ler o banco, usando o catálogo", error);
    return { ...catalogo, fonte: "catalogo", materialId: null };
  }
}

export function generateStaticParams() {
  return MATERIAIS_VITRINE.map((material) => ({ slug: material.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const material = await materialDaVitrine(slug);
  if (!material) return { title: "Material de inglês | Anderson Palafoz", robots: { index: false, follow: false } };
  return publicMetadata({
    title: `${material.titulo} | Anderson Palafoz`,
    description: material.descricao,
    path: `/materiais/vitrine/${material.slug}`,
  });
}

export default async function MaterialVitrinePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const material = await materialDaVitrine(slug);
  if (!material) notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/materiais"
        className="inline-flex min-h-11 items-center gap-2 text-base font-bold text-primary hover:underline dark:text-brand-300"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Voltar para os materiais
      </Link>

      <article className="surface-card mt-4 overflow-hidden">
        <Image
          src={material.capa}
          alt={`Capa de ${material.titulo}`}
          width={1200}
          height={400}
          sizes="(max-width: 767px) 100vw, 768px"
          className="aspect-[3/1] w-full object-cover"
          priority
        />
        <div className="p-6 sm:p-8">
          <p className="text-base font-bold uppercase text-primary dark:text-brand-300">
            {material.categoria} · {material.nivel} · {material.paginas} páginas · PDF
            {material.tamanhoArquivo ? ` · ${material.tamanhoArquivo}` : ""}
          </p>
          <h1 className="mt-2 break-words text-3xl font-black tracking-tight text-[#0B1F3A] dark:text-foreground">
            {material.titulo}
          </h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">{material.descricao}</p>
          <p className="mt-3 text-base font-semibold text-foreground">{material.uso}</p>
          <p className="mt-5 text-xl font-bold text-[#0B1F3A] dark:text-foreground">
            {material.preco ?? "Gratuito"}
          </p>

          {material.preco ? (
            <>
            <TrackedWhatsAppLink
              placement="materiais-vitrine-pagina"
              action="comprar"
              href={buildWhatsAppUrl(
                `Olá, Anderson!\n\nQuero comprar "${material.titulo}" (${material.preco}). Pode me passar o link de pagamento?`,
              )}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-semibold text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 sm:w-auto"
            >
              <MessageCircle size={16} aria-hidden="true" /> Pedir pelo WhatsApp
            </TrackedWhatsAppLink>
            <p className="mt-3 max-w-xl text-base leading-6 text-muted-foreground">{PAYMENT_LINK_NOTA}</p>
            </>
          ) : (
            <a
              href={`/api/materiais-vitrine/${material.slug}/download`}
              download
              aria-label={`Baixar grátis: ${material.titulo} (PDF${material.tamanhoArquivo ? `, ${material.tamanhoArquivo}` : ""})`}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-semibold text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 sm:w-auto"
            >
              <Download size={16} aria-hidden="true" />
              Baixar grátis{material.tamanhoArquivo ? ` (${material.tamanhoArquivo})` : ""}
            </a>
          )}
        </div>
      </article>
    </div>
  );
}
