import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getMaterialById, getRelatedMaterials, getSavedMaterialIds, getUserByEmail } from "@/lib/db";
import { hasMaterialAccess } from "@/lib/material-access";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import Link from "next/link";
import { DownloadMaterialButton } from "@/components/download-material-button";
import { MaterialProgressButton } from "@/components/material-progress-button";
import { MaterialCommentsSection } from "@/components/material-comments-section";
import { Download, FileText, Image as ImageIcon } from "lucide-react";
import { SaveMaterialButton } from "@/components/save-material-button";
import { materialDownloadPath } from "@/lib/material-download-token";
import { MaterialLoginLock } from "@/components/material-login-lock";
import { EmptyState } from "@/components/empty-state";
import { parseNumericRouteId } from "@/lib/route-id";
import { AddToCartButton } from "@/components/add-to-cart-button";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  // Slug/texto na URL não é ID: não consultar o banco com NaN.
  const numericId = parseNumericRouteId(id);
  if (numericId === null) {
    return { title: "Material de inglês | Anderson Palafoz", robots: { index: false, follow: false } };
  }
  try {
    const material = await getMaterialById(numericId);
    // Privado/excluído não vaza título/descrição nem em metadata/OG.
    if (material?.title && material.isPublic && !material.deletedAt) {
      const description = material.description || "Material de inglês com Anderson Palafoz.";
      const canonical = `/materiais/${material.id}`;
      return {
        title: `${material.title} | Anderson Palafoz`,
        description,
        alternates: { canonical },
        openGraph: {
          type: "website",
          locale: "pt_BR",
          url: canonical,
          title: material.title,
          description,
        },
        twitter: { card: "summary", title: material.title, description },
      };
    }
  } catch (error) {
    console.error("MaterialPage generateMetadata: failed to load material", error);
  }
  return { title: "Material de inglês | Anderson Palafoz", robots: { index: false, follow: false } };
}

async function MaterialDetail({ materialId }: { materialId: number }) {
  const session = await getServerSession(authOptions);
  const isAuthenticated = Boolean(session?.user?.email);
  const material = await getMaterialById(materialId);
  const user = session?.user?.email ? await getUserByEmail(session.user.email) : null;
  const canAccessMaterial = await hasMaterialAccess(user ?? null, material ?? null);
  // Prévia também pelo proxy assinado: a URL crua (Drive/Supabase) de
  // material pago não aparece no HTML de quem tem acesso.
  const accessibleFileUrl = canAccessMaterial && material?.fileUrl ? material.fileUrl : null;
  const previewUrl = accessibleFileUrl && material
    ? materialDownloadPath(material.id, user?.id ?? null)
    : null;
  const userId = Number(session?.user?.id);
  const savedMaterialIds = material && Number.isInteger(userId) && userId > 0
    ? await getSavedMaterialIds(userId, [material.id])
    : [];

  // Excluído, ou privado sem acesso: 404 genérico, sem título/descrição.
  if (!material || material.deletedAt || (!material.isPublic && !canAccessMaterial)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 py-16 dark:bg-background">
        <EmptyState
          icon={<FileText size={24} aria-hidden="true" />}
          title="Material não encontrado"
          description="Este material pode ter sido removido ou o endereço está incorreto."
          action={
            <Link href="/materiais" className="btn-primary inline-flex min-h-12 items-center justify-center">
              Voltar para os materiais
            </Link>
          }
          className="w-full max-w-xl px-6 py-12 text-center"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Breadcrumbs
          items={[
            { label: "Materiais", href: "/materiais" },
            { label: material.title, href: `/materiais/${material.id}` },
          ]}
        />

        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex rounded-lg border border-border bg-muted px-3 py-1.5 text-base font-black uppercase tracking-[0.08em] text-primary dark:border-border dark:bg-card dark:text-brand-300">
                {material.category}
              </span>
              <span className="inline-flex rounded-lg border border-border bg-white px-3 py-1.5 text-base font-black uppercase tracking-[0.08em] text-muted-foreground dark:border-border dark:bg-card dark:text-muted-foreground">
                {material.level}
              </span>
            </div>
            <SaveMaterialButton materialId={material.id} initialSaved={savedMaterialIds.includes(material.id)} />
          </div>

          <h1 className="break-words text-3xl font-black tracking-tight text-[#0B1F3A] dark:text-foreground sm:text-4xl">{material.title}</h1>

          {material.description && (
            <p className="break-words text-lg leading-relaxed text-muted-foreground dark:text-muted-foreground">{material.description}</p>
          )}

          <div className="flex items-center gap-2 text-muted-foreground text-base dark:text-muted-foreground">
            <Download size={16} aria-hidden="true" className="text-primary dark:text-brand-300" />
            <span>{material.downloads} downloads</span>
          </div>

          <div className="space-y-5 pt-4">
            {previewUrl && accessibleFileUrl && (/\.pdf(?:$|[?#])/i.test(accessibleFileUrl) || accessibleFileUrl.includes('drive.google.com')) && (
              <section className="surface-card overflow-hidden" aria-label="Visualizador do PDF">
                <div className="flex items-center gap-2 border-b border-border bg-muted/60 px-4 py-3 text-base font-bold text-foreground dark:border-border dark:bg-background dark:text-muted-foreground">
                  <FileText size={18} aria-hidden="true" className="text-primary dark:text-brand-300" />
                  Leitura prévia do PDF
                </div>
                <iframe
src={previewUrl}
          title={`Visualização de ${material.title}`}
                  className="h-[min(70vh,720px)] w-full bg-white dark:bg-card"
                  loading="lazy"
                />
              </section>
            )}
            {accessibleFileUrl && /\.(?:png|jpe?g|webp|gif)(?:$|[?#])/i.test(accessibleFileUrl) && (
              <section className="overflow-hidden rounded-lg border border-border bg-muted/60 p-4 shadow-sm" aria-label="Visualizador da imagem">
                <div className="mb-3 flex items-center gap-2 text-base font-bold text-foreground"><ImageIcon size={18} aria-hidden="true" className="text-primary dark:text-brand-300" />Pré-visualização da imagem</div>
                {/* eslint-disable-next-line @next/next/no-img-element -- prévia de material servida por token/blob, sem otimização do Next */}
                <img src={previewUrl ?? undefined} alt={`Pré-visualização de ${material.title}`} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg object-contain" />
              </section>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {!isAuthenticated && <MaterialLoginLock materialId={material.id} />}
              <MaterialProgressButton materialId={material.id} />
              {Number(material.price || 0) > 0 && material.audience !== "professor" && !canAccessMaterial && <AddToCartButton item={{kind:"material",id:material.id,title:material.title,priceCents:Math.round(Number(material.price)*100),detail:`${material.category} · ${material.level}`}} />}
              {canAccessMaterial ? (
                <DownloadMaterialButton materialId={material.id} />
              ) : (
                <p className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-warn-200 bg-warn-50 px-4 py-3 text-base font-semibold text-warn-800 dark:border-warn-800 dark:bg-warn-950/30 dark:text-warn-100"><FileText size={16} aria-hidden="true" /> Este material é liberado para alunos matriculados ou com acesso autorizado. Acha que já deveria ter acesso? <Link href="/contato#mensagem" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">Me chama no contato</Link> ou veja os <Link href="/materiais" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">guias gratuitos</Link>.</p>
              )}
            </div>

            <section aria-labelledby="material-next-step" className="rounded-lg border border-[#0B1F3A]/25 bg-white p-5 dark:border-border dark:bg-card">
              <h2 id="material-next-step" className="text-xl font-bold text-[#0B1F3A] dark:text-foreground">Quer usar este material com acompanhamento?</h2>
              <p className="mt-2 text-base leading-7 text-muted-foreground">Na aula experimental gratuita online, de cerca de 30 minutos, eu confirmo seu nível em conversa e indico por onde continuar — sem compromisso de matrícula.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/contato#experimental" className="btn-primary inline-flex min-h-12 items-center justify-center">Montar mensagem da experimental</Link>
                <Link href="/teste-de-nivel" className="btn-secondary inline-flex min-h-12 items-center justify-center">Fazer o teste de nível gratuito</Link>
              </div>
            </section>

            <MaterialCommentsSection materialId={material.id} />

            <section className="mt-12 border-t border-border pt-10 dark:border-border">
              <h2 className="text-2xl font-bold text-foreground dark:text-foreground mb-6">Materiais Relacionados</h2>
              <Suspense fallback={<p role="status" className="text-base text-muted-foreground">Carregando relacionados...</p>}>
                <RelatedMaterialsList materialId={material.id} category={material.category} level={material.level} />
              </Suspense>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

async function RelatedMaterialsList({ materialId, category, level }: { materialId: number; category: string; level: string }) {
  const related = await getRelatedMaterials(materialId, category, level, 3);
  const session = await getServerSession(authOptions);
  const userId = Number(session?.user?.id);
  const savedMaterialIds = Number.isInteger(userId) && userId > 0
    ? await getSavedMaterialIds(userId, related.map((item) => item.id))
    : [];

  if (related.length === 0) {
    return (
      <p className="text-base text-muted-foreground dark:text-muted-foreground">Nenhum material complementar encontrado nesta categoria ou nível no momento.</p>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {related.map((item) => (
        <article
          key={item.id}
          className="surface-card interactive-card group p-4"
        >
          <div className="flex items-center justify-between mb-2 gap-2">
            <span className="bg-primary/5 dark:bg-brand-950/60 text-primary dark:text-brand-300 px-2.5 py-0.5 rounded-lg text-base font-bold">
              {item.level}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-base text-muted-foreground uppercase tracking-wider">{item.category}</span>
              <SaveMaterialButton materialId={item.id} initialSaved={savedMaterialIds.includes(item.id)} />
            </div>
          </div>
          <Link href={`/materiais/${item.id}`} aria-label={`Ver detalhes de ${item.title}`} className="block min-h-11 rounded-lg py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            <h3 className="break-words text-base font-bold text-foreground dark:text-foreground group-hover:text-primary transition-colors line-clamp-2 dark:group-hover:text-brand-300">
              {item.title}
            </h3>
            <p className="text-base text-muted-foreground dark:text-muted-foreground mt-2 flex items-center gap-1 font-semibold">
              Ver detalhes &rarr;
            </p>
          </Link>
        </article>
      ))}
    </div>
  );
}

export default async function MaterialPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = parseNumericRouteId(id);
  if (numericId === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 py-16 dark:bg-background">
        <EmptyState
          icon={<FileText size={24} aria-hidden="true" />}
          title="Material não encontrado"
          description="Este material pode ter sido removido ou o endereço está incorreto. Os guias e workbooks ficam na página de materiais."
          action={
            <Link href="/materiais" className="btn-primary inline-flex min-h-12 items-center justify-center">
              Voltar para os materiais
            </Link>
          }
          className="w-full max-w-xl px-6 py-12 text-center"
        />
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 text-muted-foreground dark:bg-background dark:text-muted-foreground">
          <p role="status">Carregando material...</p>
        </div>
      }
    >
      <MaterialDetail materialId={numericId} />
    </Suspense>
  );
}
