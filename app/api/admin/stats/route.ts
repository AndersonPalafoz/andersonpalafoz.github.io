import { NextResponse } from "next/server";
import { getAdminCommerceStats, getAdminStats } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { isSuperadmin, type StoredRole } from "@/lib/role-capabilities";

export async function GET() {
  try {
    const session = await requireAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
    }

    const email = session.user.email?.toLowerCase();
    const role = session.user.role;
    const stats = await getAdminStats();
    // Comércio é complementar: se falhar, o painel continua com os demais dados.
    const commerce = isSuperadmin({ email, role: role as StoredRole })
      ? await getAdminCommerceStats().catch((commerceError) => {
          console.error("Error fetching admin commerce stats:", commerceError);
          return null;
        })
      : null;
    return NextResponse.json({ ...stats, commerce }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error fetching admin stats:", error);
    return NextResponse.json({ error: "Não foi possível carregar as estatísticas administrativas. Tente novamente." }, { status: 500 });
  }
}
