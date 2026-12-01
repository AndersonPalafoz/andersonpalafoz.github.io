import { NextResponse } from "next/server";
import { getAdminCommerceStats, getAdminStats } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { isSuperadmin, type StoredRole } from "@/lib/role-capabilities";

export async function GET() {
  try {
    const session = await requireAdmin();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const email = session.user.email?.toLowerCase();
    const role = session.user.role;
    const stats = await getAdminStats();
    const commerce = isSuperadmin({ email, role: role as StoredRole }) ? await getAdminCommerceStats() : null;
    return NextResponse.json({ ...stats, commerce }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Error fetching admin stats:", error);
    return NextResponse.json({ error: "Failed to fetch stats" }, { status: 500 });
  }
}
