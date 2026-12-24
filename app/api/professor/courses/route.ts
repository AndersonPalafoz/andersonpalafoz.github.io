import { isAdminRole } from "@/lib/role-capabilities";
import { NextResponse } from "next/server";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { getTeacherManagedCourseIds } from "@/lib/course-access";
import { isLearnerVisibleCourse } from "@/lib/course-visibility";

export async function GET() {
  // Papel/aprovação relidos do banco: pendente/recusado/excluído não opera.
  const session = await requireTeacherOrAdmin();
  if (!session) return NextResponse.json({ error: "Acesso não autorizado." }, { status: 403 });
  const rows = await db.query.courses.findMany({ orderBy: (table, { desc }) => desc(table.updatedAt) });
  const pedagogicalRows = rows.filter((course) => !course.deletedAt && isLearnerVisibleCourse(course));
  if (isAdminRole(session.user.role)) return NextResponse.json(pedagogicalRows);
  // Escopo só por vínculo explícito (auditoria A4): dono/atribuído de oferta
  // do curso. Nunca pelo nome do instrutor — nome é editável no perfil, e o
  // atalho pelo nome fixo do dono da plataforma entregava o catálogo inteiro
  // a qualquer conta professor. Sem vínculo, lista vazia (fail closed).
  if (!session.user.id) return NextResponse.json([]);
  const managedCourseIds = new Set(await getTeacherManagedCourseIds(session.user.id));
  // Professor não recebe links do Drive nem IDs do Stripe.
  return NextResponse.json(
    pedagogicalRows
      .filter((course) => managedCourseIds.has(course.id))
      .map(({ googleDriveLinks: _drive, stripeProductId: _product, stripePriceId: _price, ...safe }) => safe),
  );
}
