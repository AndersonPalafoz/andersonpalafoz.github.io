import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { ArrowLeft } from "lucide-react";
import { and, eq, isNull, ne } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseOfferStudents, courseOffers, courses } from "@/drizzle/schema";
import { canAccessProfessorPortal } from "@/lib/role-capabilities";
import { canManageCourseOffer, type AdminAuthSession } from "@/lib/admin-auth";
import { InternalClassDetail } from "@/components/internal-class-detail";
import { getExcusedAttendancePolicies } from "@/lib/attendance-policy-server";

type PageProps = { params: Promise<{ id: string }> };

export default async function InternalClassDetailPage({ params }: PageProps) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase();
  if (!session?.user || !canAccessProfessorPortal({ email, role: session.user.role })) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0 || !await canManageCourseOffer(session as AdminAuthSession, id)) notFound();
  const offer = await db.query.courseOffers.findFirst({ where: and(eq(courseOffers.id, id), isNull(courseOffers.sourceExternalClassId)) });
  if (!offer) notFound();
  const course = await db.query.courses.findFirst({ where: eq(courses.id, offer.courseId) });
  const [offerPolicies, coursePolicies] = await Promise.all([getExcusedAttendancePolicies("offer", [id]), getExcusedAttendancePolicies("course", [offer.courseId])]);
  const students = await db.query.courseOfferStudents.findMany({ where: and(eq(courseOfferStudents.offerId, id), isNull(courseOfferStudents.externalStudentId), ne(courseOfferStudents.status, "cancelled")), orderBy: (table, { asc }) => [asc(table.name)] });

  return <main className="min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8"><div className="page-container space-y-5"><Link href="/professor/turmas-internas" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"><ArrowLeft size={16} aria-hidden="true" /> Voltar para turmas internas</Link><InternalClassDetail offer={{ ...offer, id: offer.id, excusedAttendancePolicy: offerPolicies.get(id) ?? "inherit", resolvedExcusedAttendancePolicy: offerPolicies.get(id) ?? coursePolicies.get(offer.courseId) ?? "absence" }} course={course ? { title: course.title, level: course.level } : null} students={students.map((student) => ({ id: student.id, name: student.name, email: student.email }))} role={session.user.role ?? "admin"} /></div></main>;
}
