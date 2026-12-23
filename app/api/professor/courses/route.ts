import { isAdminRole } from "@/lib/role-capabilities";
import { NextResponse } from "next/server";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { isLearnerVisibleCourse } from "@/lib/course-visibility";

export async function GET() {
  // Papel/aprovação relidos do banco: pendente/recusado/excluído não opera.
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const rows = await db.query.courses.findMany({ orderBy: (table, { desc }) => desc(table.updatedAt) });
  const pedagogicalRows = rows.filter((course) => !course.deletedAt && isLearnerVisibleCourse(course));
  if (isAdminRole(session.user.role)) return NextResponse.json(pedagogicalRows);
  const teacher = session.user.email ? await db.query.users.findFirst({ where: eq(users.email, session.user.email) }) : null;
  // Professor não recebe links do Drive nem IDs do Stripe.
  return NextResponse.json(
    pedagogicalRows
      .filter((course) => course.instructor === "Anderson Palafoz" || course.instructor === teacher?.name)
      .map(({ googleDriveLinks: _drive, stripeProductId: _product, stripePriceId: _price, ...safe }) => safe),
  );
}
