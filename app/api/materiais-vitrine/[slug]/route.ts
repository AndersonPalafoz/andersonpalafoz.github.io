import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { isStudentPreview } from "@/lib/role-preview-server";

const loaders = {
  "workbook-present-simple": () => import("@/lib/material-paid-data/workbook-present-simple"),
  "entrevistas": () => import("@/lib/material-paid-data/entrevistas"),
  "workbook-past-simple": () => import("@/lib/material-paid-data/workbook-past-simple"),
} as const;

// Visualizacao de material pago da vitrine: somente superadmin autenticado,
// conferido no servidor pelo papel gravado no banco. Sem URL publica.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loader = loaders[slug as keyof typeof loaders];
  if (!loader) return new Response("Not found", { status: 404 });
  const session = await getServerSession(authOptions);
  const user = session?.user?.email
    ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) })
    : null;
  if (!user || user.deletedAt || user.approvalStatus !== "approved" || user.mustChangePassword || user.role !== "super_admin" || (await isStudentPreview())) {
    return new Response("Acesso negado.", { status: 403 });
  }
  const { base64 } = await loader();
  const bytes = Buffer.from(base64, "base64");
  return new Response(bytes, { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${slug}.pdf"`,
    "Content-Length": String(bytes.length),
    "Cache-Control": "private, no-store",
  }});
}
