import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/admin-auth";

// Mesma barreira server-side de cupons/auditoria: admin comum não abre a
// página para só então descobrir o 403 da API.
export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSuperAdmin();
  if (!session) redirect("/admin?notice=restricted");
  return children;
}
