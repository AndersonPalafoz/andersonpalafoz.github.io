export const dynamic = "force-dynamic";

import { getUserByEmail, db } from "@/lib/db";
import { materials } from "@/drizzle/schema";
import { getAccessibleCourseIds, getManuallyGrantedMaterialIds, materialAccessWhere } from "@/lib/material-access";
import { previewStudentUser } from "@/lib/role-preview-server";
import { materialProgress } from "@/drizzle/schema";
import { and, asc, eq } from "drizzle-orm";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText } from "lucide-react";
import { DownloadMaterialButton } from "@/components/download-material-button";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Biblioteca | Anderson Palafoz" };

export default async function BibliotecaPage() {
  const session = await getServerSession(authOptions);
  const foundUser = session?.user?.email ? await getUserByEmail(session.user.email) : null;
  const user = await previewStudentUser(foundUser ?? null);
  const [courseIds, materialIds] = await Promise.all([
    getAccessibleCourseIds(user ?? null),
    getManuallyGrantedMaterialIds(user ?? null),
  ]);
  const materiais = await db
    .select({
      id: materials.id,
      title: materials.title,
      category: materials.category,
      level: materials.level,
      downloads: materials.downloads,
      description: materials.description,
    })
    .from(materials)
    .where(materialAccessWhere(user ?? null, courseIds, materialIds))
    .orderBy(asc(materials.title), asc(materials.id));
  const completedRows = user ? await db.select({ materialId: materialProgress.materialId }).from(materialProgress).where(and(eq(materialProgress.userId, user.id), eq(materialProgress.completed, true))) : [];
  const completedMaterialIds = new Set(completedRows.map((row) => row.materialId));

  return (
    <div className="space-y-6 bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
      <div className="border-b border-border pb-6 dark:border-border">
        <PageHeader kicker="Recursos de estudo" title="Biblioteca" lede="Materiais públicos e liberados para a sua conta" />
      </div>

      {materiais.length === 0 ? (
        <EmptyState icon={<FileText size={24} aria-hidden="true" />} title="Nenhum material disponível no momento" description="Nenhum material liberado para a sua conta foi encontrado aqui. Os materiais públicos e pagos da vitrine ficam em Materiais; material de curso aparece aqui depois que o acesso é liberado." action={<Link href="/materiais" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Ver materiais <ArrowRight size={16} aria-hidden="true" /></Link>} />
      ) : (
        <div className="space-y-3">
          {materiais.map((material) => (
            <div
              key={material.id}
              className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 transition hover:shadow-sm dark:border-border dark:bg-card sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-4 flex-1 min-w-0">
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-border bg-muted dark:border-border dark:bg-muted">
                  <FileText className="text-primary" size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="break-words font-black text-foreground dark:text-foreground">
                    {material.title}
                  </h3>
                  <p className="break-words text-base text-muted-foreground dark:text-muted-foreground">
                    {material.category} • Nível {material.level}{material.downloads > 0 ? ` • ${material.downloads} ${material.downloads === 1 ? "download" : "downloads"}` : ""}
                  </p>
                  {material.description && <p className="mt-1 break-words text-base leading-6 text-muted-foreground dark:text-muted-foreground">{material.description}</p>}
                  {completedMaterialIds.has(material.id) && <span className="mt-2 inline-flex items-center gap-1 text-base font-bold text-success-700 dark:text-success-300"><CheckCircle2 size={14} /> Material concluído</span>}
                </div>
              </div>

              <DownloadMaterialButton materialId={material.id} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
