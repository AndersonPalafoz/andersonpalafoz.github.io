import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { ArrowLeft, Layers3 } from "lucide-react";
import { and, count, eq, isNull } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseOfferStudents, courseOffers, courses, users } from "@/drizzle/schema";
import { canAccessProfessorPortal, getEffectiveRole, isAdminRole } from "@/lib/role-capabilities";
import { listCourseOffers } from "@/lib/course-offer-service";
import { InternalClassesWorkspace, type InternalClass } from "@/components/internal-classes-workspace";
import { InternalClassCreatePanel } from "@/components/internal-class-create-panel";
import { getTeacherCourses } from "@/lib/teacher";

export const metadata = { title: "Turmas Internas | Anderson Palafoz", description: "Gestão das turmas vinculadas aos cursos internos da plataforma." };

type PageProps = { searchParams?: Promise<{ new?: string | string[] }> };

export default async function InternalClassesPage({ searchParams }: PageProps) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase();
  if (!session?.user || !canAccessProfessorPortal({ email, role: session.user.role })) redirect("/login?callbackUrl=/professor/turmas-internas");
  const role = getEffectiveRole({ email, role: session.user.role });
  const user = email ? await db.query.users.findFirst({ where: eq(users.email, email) }) : undefined;
  if (!user) redirect("/login?callbackUrl=/professor/turmas-internas");
  const isGlobalAdmin = isAdminRole(role);
  const offers = (await listCourseOffers({ userId: user.id, globalAdmin: isGlobalAdmin, includeDeleted: true })).filter((offer) => !offer.sourceExternalClassId);
  const availableCourses = isGlobalAdmin
    ? await db.query.courses.findMany({ where: isNull(courses.deletedAt), columns: { id: true, title: true, level: true } })
    : (await getTeacherCourses(email)).map((course) => ({ id: course.id, title: course.title, level: course.level }));
  const requestedNew = (await searchParams)?.new;
  const showCreatePanel = (Array.isArray(requestedNew) ? requestedNew[0] : requestedNew) === "internal-class";
  const rows: InternalClass[] = [];
  for (const offer of offers) {
    const course = await db.query.courses.findFirst({ where: eq(courses.id, offer.courseId) });
    const [studentCount] = await db.select({ value: count(courseOfferStudents.id) }).from(courseOfferStudents).where(and(eq(courseOfferStudents.offerId, offer.id), isNull(courseOfferStudents.completedAt), isNull(courseOfferStudents.externalStudentId)));
    if (course) rows.push({ id: offer.id, offerName: offer.offerName, academicTerm: offer.academicTerm, institution: offer.institution, status: offer.status, modality: offer.modality, classDays: offer.classDays, classTime: offer.classTime, workloadHours: offer.workloadHours, durationType: offer.durationType, durationValue: offer.durationValue, durationUnit: offer.durationUnit, courseTitle: course.title, courseLevel: course.level, studentCount: Number(studentCount?.value ?? 0) });
  }

  return <main className="min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8"><div className="page-container space-y-8"><header className="dashboard-hero rounded-lg p-5 sm:p-8"><Link href="/professor" className="mb-4 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:underline"><ArrowLeft size={16} aria-hidden="true" /> Voltar ao painel</Link><div className="flex items-start gap-4"><div className="shrink-0 rounded-lg border border-border bg-muted p-3 text-primary dark:border-border dark:bg-muted dark:text-brand-300"><Layers3 size={26} aria-hidden="true" /></div><div className="min-w-0"><p className="section-kicker">Turmas internas</p><h1 className="mt-1 text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Turmas internas</h1><p className="mt-2 max-w-2xl text-base leading-6 text-muted-foreground dark:text-muted-foreground">Crie ofertas de cursos que funcionam dentro da plataforma, acompanhe alunos e mantenha conteúdo, presença e progresso no mesmo lugar.</p></div></div></header>{showCreatePanel && <InternalClassCreatePanel courses={availableCourses} />}<InternalClassesWorkspace classes={rows} canCreate={role !== "student"} /></div></main>;
}
