import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { canAccessProfessorPortal, getEffectiveRole, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { getLayoutDbUser } from "@/lib/layout-auth";
import { decideLayoutAccess } from "@/lib/layout-auth-policy";
import { RolePreviewProvider } from "@/components/role-preview";
import DashboardShell from "@/app/dashboard/dashboard-shell";

export default async function ProfessorLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase();
  // Papel relido do banco (rebaixamento vale já na página).
  const dbUser = await getLayoutDbUser(email);
  const decision = decideLayoutAccess("professor", Boolean(session?.user), dbUser);
  const role = dbUser?.role as StoredRole | undefined;
  if (!session?.user) redirect("/login?callbackUrl=/professor");
  if (!decision.allowed) redirect(decision.redirectTo);
  if (!canAccessProfessorPortal({ email, role })) redirect("/");
  const actualRole = getEffectiveRole({ email, role });
  const canPreviewRoles = isSuperadmin({ email, role });

  return (
    <RolePreviewProvider actualRole={actualRole} enabled={canPreviewRoles}><DashboardShell initialAvatarUrl={session.user.avatarUrl || session.user.image || null}>{children}</DashboardShell></RolePreviewProvider>
  );
}
