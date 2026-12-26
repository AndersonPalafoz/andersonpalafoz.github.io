import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getCourseById, getModulesByCourse, getLessonsByModule, getResumeLesson, db } from "@/lib/db";
import { formatLevel } from "@/lib/levels";
import { EnrollButton } from "@/components/enroll-button";
import { CourseWaitlistButton } from "@/components/course-waitlist-button";
import { CertificateModal } from "@/components/certificate-modal";
import { CourseEngagement } from "@/components/course-engagement";
import { BookOpen, Layers, PlayCircle, Clock, CheckCircle, ExternalLink, HardDrive } from "lucide-react";
import { lessonProgress, users } from "@/drizzle/schema";
import { and, eq } from "drizzle-orm";
import { parseGoogleDriveLinks } from "@/lib/google-drive-links";
import { getCourseTypeDefinition, getSyncModalityLabel } from "@/lib/course-types";
import { listPublishedCourseOffers } from "@/lib/course-offer-service";
import { ExternalCourseCta } from "@/components/external-course-cta";
import { EmptyState } from "@/components/empty-state";
import { hasCourseEnrollmentAccess } from "@/lib/course-access";
import { isCourseFree } from "@/lib/course-pricing";
import { exactCourseProgressPercent } from "@/lib/enrollment-progress";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const course = await getCourseById(Number(id));
    if (course?.title && course.status === "published") {
      const description = course.description || "Curso de inglês com Anderson Palafoz.";
      const canonical = `/cursos/${course.id}`;
      return {
        title: `${course.title} | Anderson Palafoz`,
        description,
        alternates: { canonical },
        openGraph: {
          type: "website",
          locale: "pt_BR",
          url: canonical,
          title: course.title,
          description,
        },
        twitter: { card: "summary", title: course.title, description },
      };
    }
  } catch (error) {
    console.error("CoursePage generateMetadata: failed to load course", error);
  }
  return { title: "Curso de inglês | Anderson Palafoz" };
}

async function CourseModulesList({ courseId, userId, offerId }: { courseId: number; userId?: number; offerId?: number | null }) {
  let modules: any[] = [];
  try {
    modules = await getModulesByCourse(courseId);
  } catch (err) {
    console.error("CourseModulesList: failed to fetch modules", err);
  }

  if (!modules || modules.length === 0) {
    return (
      <div className="rounded-lg border border-warn-200 bg-warn-50 p-6 shadow-sm dark:border-warn-800 dark:bg-warn-950/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div role="status" className="text-base leading-6 text-warn-950 dark:text-warn-100">
          <p className="font-bold text-base mb-1">Conteúdo em preparação</p>
          <p>Este curso ainda não tem módulos publicados. O progresso e o certificado permanecerão bloqueados até que o conteúdo seja disponibilizado.</p>
        </div>
        <CourseWaitlistButton courseId={courseId} />
      </div>
    );
  }

  // Buscar progresso de aulas do usuário se logado
  let completedLessonIds = new Set<number>();
  if (userId) {
    const allModuleIds = modules.map(m => m.id);
    if (allModuleIds.length > 0) {
      // Obter todas as aulas do curso
      const courseLessons = [];
      for (const modId of allModuleIds) {
        const lessonsInMod = await getLessonsByModule(modId);
        courseLessons.push(...lessonsInMod);
      }
      const lessonIds = courseLessons.map(l => l.id);
      if (lessonIds.length > 0) {
        const progressRecords = await db.query.lessonProgress.findMany({
          where: eq(lessonProgress.userId, userId),
        });
        progressRecords.forEach(p => {
          if (p.completed === 1) completedLessonIds.add(p.lessonId);
        });
      }
    }
  }

  const modulesWithLessons = await Promise.all(
    modules.map(async (mod) => {
      const lessons = await getLessonsByModule(mod.id).catch((error) => {
        console.error("CourseModulesList: failed to fetch lessons", { moduleId: mod.id, error });
        return [];
      });
      const completedInMod = lessons.filter(l => completedLessonIds.has(l.id)).length;
      return { mod, lessons, completedInMod };
    })
  );
  const totalLessons = modulesWithLessons.reduce((total, item) => total + item.lessons.length, 0);

  return (
    <div className="space-y-6">
      {totalLessons === 0 && (
        <div className="rounded-lg border border-warn-200 bg-warn-50 p-6 shadow-sm dark:border-warn-800 dark:bg-warn-950/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div role="status" className="text-base leading-6 text-warn-950 dark:text-warn-100">
            <p className="font-bold text-base mb-1">Conteúdo em preparação</p>
            <p>Este curso já possui módulos cadastrados, mas nenhuma aula foi publicada ainda. O progresso e o certificado permanecerão bloqueados até que as aulas sejam disponibilizadas.</p>
          </div>
          <CourseWaitlistButton courseId={courseId} />
        </div>
      )}
      {modulesWithLessons.map(({ mod, lessons, completedInMod }) => {
        return (
          <div key={mod.id} className="surface-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="min-w-0">
                <span className="text-base font-bold uppercase tracking-wider text-primary dark:text-brand-300">Módulo {mod.order}</span>
                <h3 className="text-xl font-bold text-foreground mt-1 break-words">{mod.title}</h3>
                {mod.description && <p className="text-foreground dark:text-muted-foreground text-base mt-1">{mod.description}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-base font-semibold bg-muted px-3 py-1 rounded-lg text-foreground dark:text-muted-foreground">
                  {completedInMod}/{lessons.length} concluídas
                </span>
              </div>
            </div>

            {lessons.length > 0 ? (
              <div className="divide-y divide-border border-t border-border pt-3">
                {lessons.map((lesson) => {
                  const isDone = completedLessonIds.has(lesson.id);
                  return (
                    <Link
                      key={lesson.id}
                      href={`/cursos/${courseId}/aulas/${lesson.id}${offerId ? `?offerId=${offerId}` : ""}`}
                      className="flex items-center justify-between py-3 px-3 rounded-lg hover:bg-primary/5 transition group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-full border transition ${isDone
                            ? "border-success-200 bg-success-50 text-success-600 dark:text-success-300 dark:bg-success-950/60"
                            : "border-primary/15 bg-primary/5 text-primary group-hover:scale-110 dark:text-brand-300"
                            }`}
                          aria-label={isDone ? "Aula concluída" : "Aula não concluída"}
                          title={isDone ? "Aula concluída" : "Aula não concluída"}
                        >
                          {isDone ? <CheckCircle size={20} aria-hidden="true" /> : <PlayCircle size={20} aria-hidden="true" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className={`font-semibold transition line-clamp-2 ${isDone ? "text-success-700 dark:text-success-300" : "text-foreground group-hover:text-primary dark:group-hover:text-brand-300"}`}>
                              Aula #{lesson.order}: {lesson.title}
                            </p>
                            {isDone && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-success-50 px-2 py-0.5 text-base font-bold text-success-700 dark:text-success-300 dark:bg-success-950/60">
                                <CheckCircle size={12} aria-hidden="true" /> Concluída
                              </span>
                            )}
                          </div>
                          {lesson.description && (
                            <p className="text-base text-muted-foreground dark:text-muted-foreground line-clamp-1">{lesson.description}</p>
                          )}
                        </div>
                      </div>
                      {lesson.duration ? (
                        <div className="flex items-center gap-2 text-base text-muted-foreground dark:text-muted-foreground flex-shrink-0">
                          <Clock size={14} aria-hidden="true" />
                          <span>{lesson.duration} min</span>
                        </div>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="text-base text-muted-foreground pt-2 border-t border-border">Nenhuma aula cadastrada neste módulo.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

async function CourseDetail({ courseId, offerId }: { courseId: number; offerId?: number | null }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  const course = await getCourseById(courseId);

  if (!course) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 py-16 dark:bg-background">
        <EmptyState
          icon={<BookOpen size={24} aria-hidden="true" />}
          title="Curso não encontrado"
          description="Este curso pode ter sido removido ou o endereço está incorreto."
          action={
            <Link href="/cursos" className="btn-primary inline-flex min-h-12 items-center justify-center">
              Voltar para os cursos
            </Link>
          }
          className="w-full max-w-xl px-6 py-12 text-center"
        />
      </div>
    );
  }

  const accountForStatus = user?.email ? await db.query.users.findFirst({ where: eq(users.email, user.email) }) : null;
  const canPreviewUnpublished = accountForStatus && !accountForStatus.deletedAt && accountForStatus.approvalStatus === "approved" && (accountForStatus.role === "admin" || accountForStatus.role === "super_admin");
  if (course.status != null && course.status !== "published" && !canPreviewUnpublished) {
    return (<div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 py-16 dark:bg-background"><EmptyState icon={<BookOpen size={24} aria-hidden="true" />} title="Curso não encontrado" description="Este curso pode ter sido removido ou o endereço está incorreto." action={<Link href="/cursos" className="btn-primary inline-flex min-h-12 items-center justify-center">Voltar para os cursos</Link>} className="w-full max-w-xl px-6 py-12 text-center" /></div>);
  }
  const isExternalCourse = course.courseType === 4;
  const account = user?.email ? await db.query.users.findFirst({ where: eq(users.email, user.email) }) : null;
  const activeAccount = account && !account.deletedAt && account.approvalStatus === "approved" ? account : null;
  // Acesso pela regra central (lib/course-access): gratuito NÃO externo é
  // público; externo/pago exige vínculo real (matrícula, compra CUMPRIDA,
  // cortesia, oferta não cancelada, professor vinculado) ou admin. A
  // checagem manual anterior contava compra ainda não cumprida e ignorava
  // matrícula em oferta.
  const courseFree = isCourseFree(course);
  const hasCourseAccess =
    (courseFree && !isExternalCourse) ||
    (activeAccount
      ? await hasCourseEnrollmentAccess(
          { id: activeAccount.id, role: activeAccount.role, approvalStatus: activeAccount.approvalStatus, deletedAt: activeAccount.deletedAt },
          course,
        )
      : false);
  const hasExternalCourseAccess = !isExternalCourse || hasCourseAccess;

  if (isExternalCourse && !hasExternalCourseAccess) {
    return (
      <div className="min-h-screen bg-white dark:bg-background px-4 py-20">
        <div className="mx-auto max-w-xl rounded-lg border border-warn-200 bg-warn-50 p-5 sm:p-8 text-center shadow-sm dark:border-warn-800 dark:bg-warn-950/30">
          <h1 className="text-2xl font-black text-warn-950 dark:text-warn-100">Curso externo com acesso restrito</h1>
          <p className="mt-3 text-base leading-6 text-warn-900 dark:text-warn-200">Este curso é administrado para uma turma ou organização específica. Entre na sua conta autorizada ou fale com o professor para solicitar acesso.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={`/login?callbackUrl=${encodeURIComponent(`/cursos/${course.id}`)}`} className="inline-flex min-h-11 items-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-bold text-white transition-colors hover:bg-[#8F0E15]">Entrar para continuar</Link>
            <Link href="/contato" className="inline-flex min-h-11 items-center rounded-lg border border-warn-700 px-5 py-3 text-base font-bold text-warn-950 transition-colors hover:bg-warn-100 dark:text-warn-100 dark:hover:bg-warn-900/40">Falar com o professor</Link>
          </div>
        </div>
      </div>
    );
  }

  let modules: any[] = [];
  try {
    modules = await getModulesByCourse(courseId);
  } catch (err) {
    console.error("Failed to load modules for course", courseId, err);
  }

  const offers = await listPublishedCourseOffers(courseId).catch((error) => {
    console.error("CourseDetail: failed to load published offers", { courseId, error });
    return [];
  });

  const resumeLesson = user?.id
    ? await getResumeLesson(Number(user.id), courseId).catch((error) => {
        console.error("Failed to resolve resume lesson", { courseId, userId: user.id, error });
        return null;
      })
    : null;

  const driveLinks = hasCourseAccess ? parseGoogleDriveLinks((course as any).googleDriveLinks) : [];
  const courseType = getCourseTypeDefinition(course.courseType);
  const syncLabel = getSyncModalityLabel(course.syncModality);

  // Calcular progresso total do curso para exibição visual de forma segura
  let totalLessonsCount = 0;
  let completedLessonsCount = 0;
  if (user?.id) {
    try {
      for (const mod of modules) {
        const lessonsInMod = await getLessonsByModule(mod.id).catch(() => []);
        totalLessonsCount += lessonsInMod.length;
        for (const l of lessonsInMod) {
          const lp = await db.query.lessonProgress.findFirst({
            where: (table) => and(eq(table.userId, Number(user.id)), eq(table.lessonId, l.id)),
          }).catch(() => null);
          if (lp && lp.completed === 1) completedLessonsCount++;
        }
      }
    } catch (err) {
      console.error("Failed to calculate course progress for user", user.id, err);
    }
  }

  const progressPercentage = exactCourseProgressPercent(completedLessonsCount, totalLessonsCount);

  return (
    <div className="min-h-screen bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <Breadcrumbs
          items={[
            { label: "Cursos", href: "/cursos" },
            { label: course.title, href: `/cursos/${course.id}` },
          ]}
        />

        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex shrink-0 rounded-lg border border-border bg-muted px-3 py-1.5 text-base font-black uppercase tracking-[0.16em] text-primary dark:border-border dark:bg-card dark:text-brand-300">
              {formatLevel(course.level)}
            </span>
            {user && (
                <span className="min-w-0 text-base font-bold text-foreground bg-muted px-4 py-1.5 rounded-lg">
                Progresso: {progressPercentage}% concluído {totalLessonsCount > 0 ? `(${completedLessonsCount}/${totalLessonsCount} aulas)` : "(aulas ainda não publicadas)"}
              </span>
            )}
          </div>

          <h1 className="text-4xl font-black tracking-tight text-foreground dark:text-foreground break-words">{course.title}</h1>

          <section className={`rounded-lg border p-5 shadow-sm sm:p-6 ${courseType.className}`} aria-labelledby="course-type-title">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-base font-black uppercase tracking-[0.16em]">Modalidade do curso</p>
                <h2 id="course-type-title" className="mt-1 text-xl font-black">{courseType.label}</h2>
                <p className="mt-2 max-w-2xl text-base leading-6">{courseType.description}</p>
              </div>
              <span className="w-fit rounded-lg bg-card/80 dark:bg-black/20 px-3 py-1.5 text-base font-black shadow-sm">{courseType.tag}</span>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-base font-bold">
              <span className="rounded-lg bg-white/75 dark:bg-black/20 px-3 py-1.5">{syncLabel}</span>
              {courseType.id === 1 && <span className="rounded-lg bg-white/75 dark:bg-black/20 px-3 py-1.5">Acesso assíncrono</span>}
              {courseType.id === 4 && <span className="rounded-lg bg-white/75 dark:bg-black/20 px-3 py-1.5">Gestão de turma institucional</span>}
            </div>
            {/* URL do ambiente externo só para quem tem acesso ao curso:
                sem acesso, o endereço não vai nem para o HTML. */}
            {hasCourseAccess && course.externalRedirectUrl && (courseType.id === 1 || courseType.id === 4) && (
              <ExternalCourseCta href={course.externalRedirectUrl} />
            )}
            {(courseType.id === 3 || courseType.id === 5) && (
              <Link href={`/contato?curso=${course.id}`} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white dark:bg-black/20 px-4 py-3 text-base font-black shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2">
                {courseType.id === 5 ? "Entrar em contato para agendar" : "Falar comigo sobre este curso"} <ExternalLink size={16} aria-hidden="true" />
              </Link>
            )}
          </section>

          {/* Barra de Progresso Visual */}
          {user && (
            <div className="space-y-3">
              <div
                className="w-full bg-muted dark:bg-muted rounded-lg h-3 overflow-hidden"
                role="progressbar"
                aria-label={`Progresso no curso ${course.title}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercentage}
                aria-valuetext={`${progressPercentage}% concluído`}
              >
                <div
                  className="bg-primary h-3 rounded-lg transition-all duration-500"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
              {progressPercentage === 100 && (
                <div className="flex flex-col sm:flex-row items-center justify-between bg-success-50 dark:bg-success-950/40 border border-success-200 dark:border-success-900/70 p-4 rounded-lg gap-4">
                  <div>
                    <p className="font-bold text-success-900 dark:text-success-100">Parabéns! Você concluiu 100% deste curso.</p>
                    <p className="text-base text-success-700 dark:text-success-200">Seu certificado de conclusão já está disponível para emissão.</p>
                  </div>
                  <CertificateModal courseId={course.id} courseName={course.title} percentage={progressPercentage} />
                </div>
              )}
            </div>
          )}

          {course.description && (
            <p className="text-lg text-foreground dark:text-muted-foreground leading-relaxed">{course.description}</p>
          )}

          <div className="flex flex-wrap items-center gap-6 text-foreground dark:text-muted-foreground text-base">
            <div className="flex items-center gap-2">
              <Layers size={18} aria-hidden="true" className="text-primary dark:text-brand-300" />
              <span>{modules.length} {modules.length === 1 ? "módulo" : "módulos"}</span>
            </div>
            {course.instructor && (
              <div className="flex items-center gap-2">
                <BookOpen size={18} aria-hidden="true" className="text-primary dark:text-brand-300" />
                <span>{course.instructor}</span>
              </div>
            )}
            <div className={`rounded-lg px-3 py-1.5 text-base font-bold ${courseFree ? "bg-success-50 text-success-700 dark:text-success-300 dark:bg-success-950/60" : "bg-warn-50 text-warn-700 dark:text-warn-300 dark:bg-warn-950/60"}`}>
              {courseFree ? "Curso gratuito" : `Curso pago · R$ ${Number(course.price || 0).toFixed(2).replace(".", ",")}`}
            </div>
          </div>

          {driveLinks.length > 0 && (
          <section
            aria-labelledby="google-drive-materials-title"
            className="relative overflow-hidden rounded-lg border border-brand-100 dark:border-border bg-brand-50 dark:bg-muted/30 p-5 shadow-sm sm:p-7"
          >
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-muted/50 text-brand-700 dark:text-brand-100 shadow-sm ring-1 ring-brand-50 dark:ring-border" aria-hidden="true">
                  <HardDrive size={22} strokeWidth={2.2} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="mb-1 text-base font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-300">Materiais complementares</p>
                  <h2 id="google-drive-materials-title" className="text-xl font-bold text-foreground dark:text-foreground">Materiais no Google Drive</h2>
                  <p className="mt-1 max-w-2xl text-base leading-relaxed text-muted-foreground dark:text-muted-foreground">
                    Acesse os arquivos disponibilizados para este curso em uma nova aba, diretamente no Google Drive.
                  </p>
                </div>
              </div>
              <span className="w-fit shrink-0 rounded-lg bg-white dark:bg-card/60 px-3 py-1 text-base font-semibold text-brand-700 dark:text-brand-100 shadow-sm ring-1 ring-brand-50 dark:ring-border">
                {driveLinks.length} {driveLinks.length === 1 ? "link disponível" : "links disponíveis"}
              </span>
            </div>

            <ul className="relative mt-6 grid gap-3 sm:grid-cols-2" aria-label="Links de materiais do Google Drive">
                {driveLinks.map((link, index) => (
                  <li key={link}>
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-16 items-center justify-between gap-4 rounded-lg border border-brand-50 dark:border-border bg-card/90 dark:bg-card/40 px-4 py-3 text-left shadow-sm transition hover:border-brand-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
                      aria-label={`Abrir material ${index + 1} no Google Drive em nova aba`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 dark:bg-muted/50 text-brand-700 dark:text-brand-100" aria-hidden="true">
                          <BookOpen size={18} aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-base font-semibold text-foreground dark:text-foreground">Material {index + 1}</span>
                          <span className="block truncate text-base text-muted-foreground dark:text-muted-foreground">Link direto do Google Drive</span>
                        </span>
                      </span>
                      <ExternalLink className="shrink-0 text-brand-700 transition-transform group-hover:translate-x-0.5 dark:text-brand-300" size={18} aria-hidden="true" />
                    </a>
                  </li>
                ))}
            </ul>
          </section>
          )}

          <div className="pt-4 pb-2 flex flex-col sm:flex-row items-center gap-4">
            <EnrollButton
              courseId={course.id}
              isFree={courseFree}
              price={course.price}
              courseTitle={course.title}
              resumeLessonId={resumeLesson?.lesson.id ?? null}
              offerId={offerId}
              offers={offers.map((offer) => ({
                id: offer.id,
                offerName: offer.offerName,
                academicTerm: offer.academicTerm,
                institution: offer.institution,
                modality: offer.modality,
                classDays: offer.classDays,
                classTime: offer.classTime,
                status: offer.status,
                deletedAt: offer.deletedAt,
              }))}
            />
            <CertificateModal courseId={course.id} courseName={course.title} percentage={progressPercentage} />
          </div>

          <div className="border-t border-border pt-6 dark:border-border"><h2 className="text-2xl font-bold text-foreground mb-6">Módulos e Aulas do Curso</h2><CourseModulesList courseId={course.id} userId={user?.id ? Number(user.id) : undefined} offerId={offerId} /></div>
          <CourseEngagement courseId={course.id} />
        </div>
      </div>
    </div>
  );
}

export default async function CoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ offerId?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const parsedOfferId = query?.offerId ? Number(query.offerId) : null;
  const validOfferId = parsedOfferId !== null && Number.isInteger(parsedOfferId) && parsedOfferId > 0 ? parsedOfferId : null;

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-muted/60 dark:bg-background">
          <p className="text-foreground dark:text-muted-foreground">Carregando curso...</p>
        </div>
      }
    >
      <CourseDetail courseId={parseInt(id)} offerId={validOfferId} />
    </Suspense>
  );
}
