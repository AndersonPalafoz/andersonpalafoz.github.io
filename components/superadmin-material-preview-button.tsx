"use client";

import { Eye } from "lucide-react";
import { useSession } from "next-auth/react";
import { useLocalStorageSnapshot } from "@/lib/use-local-storage-snapshot";

export function SuperAdminMaterialPreviewButton({ slug }: { slug: string }) {
  const { data: session } = useSession();
  const isSuperAdmin = (session?.user as { role?: string } | undefined)?.role === "super_admin";
  // Em "ver como" (aluno/professor/admin) o atalho de superadmin some:
  // a visão simulada não pode mostrar o que aquele papel não vê.
  const previewRole = useLocalStorageSnapshot("ap-role-preview");
  if (!isSuperAdmin || previewRole) return null;
  return (
    <a href={`/api/materiais-vitrine/${slug}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-5 py-2.5 text-base font-semibold text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A] focus-visible:ring-offset-2 dark:bg-white dark:text-[#0B1F3A]">
      <Eye size={16} aria-hidden="true" /> Visualizar como superadmin
    </a>
  );
}
