import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import DashboardShell from "./dashboard-shell";
import { RolePreviewProvider } from "@/components/role-preview";
import { getEffectiveRole, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { getLayoutDbUser } from "@/lib/layout-auth";
import { decideLayoutAccess } from "@/lib/layout-auth-policy";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase();
  // Aprovação/papel relidos do banco (claims antigas não renderizam).
  const dbUser = await getLayoutDbUser(email);
  const decision = decideLayoutAccess("dashboard", Boolean(session?.user), dbUser);
  const approvalStatus = dbUser?.approvalStatus;
  if (!session?.user) redirect("/login?callbackUrl=/dashboard");
  if (!decision.allowed) redirect(decision.redirectTo);
  if (approvalStatus === "rejected") redirect("/acesso-negado?reason=blocked");
  const actualRole = getEffectiveRole({ email, role: dbUser?.role as StoredRole | undefined });

  return <RolePreviewProvider actualRole={actualRole} enabled={isSuperadmin({ email, role: dbUser?.role as StoredRole | undefined })}><DashboardShell initialAvatarUrl={session.user.avatarUrl || session.user.image || null}>{children}</DashboardShell></RolePreviewProvider>;
}
