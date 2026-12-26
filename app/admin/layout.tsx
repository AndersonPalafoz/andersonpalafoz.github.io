import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { RolePreviewProvider } from "@/components/role-preview";
import DashboardShell from "@/app/dashboard/dashboard-shell";
import { getEffectiveRole, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { getLayoutDbUser } from "@/lib/layout-auth";
import { decideLayoutAccess } from "@/lib/layout-auth-policy";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Painel de administração | Anderson Palafoz",
  description: "Painel administrativo para gerenciar cursos, materiais e usuários",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase();
  // Papel relido do banco: rebaixamento/exclusão valem já na página, sem
  // esperar o JWT expirar (as APIs já reliam; o layout agora também).
  const dbUser = await getLayoutDbUser(email);
  const decision = decideLayoutAccess("admin", Boolean(session?.user), dbUser);
  if (!decision.allowed) {
    redirect(decision.redirectTo);
  }
  const role = dbUser?.role as StoredRole | undefined;
  const actualRole = getEffectiveRole({ email, role });
  const canPreviewRoles = isSuperadmin({ email, role });

  return (
    <RolePreviewProvider actualRole={actualRole} enabled={canPreviewRoles}><DashboardShell initialAvatarUrl={dbUser?.avatarUrl || session?.user?.avatarUrl || session?.user?.image || null}>{children}</DashboardShell></RolePreviewProvider>
  );
}
