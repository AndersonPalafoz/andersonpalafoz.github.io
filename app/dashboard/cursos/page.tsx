import Link from "next/link";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { getUserEnrollments, getResumeLesson } from "@/lib/db";
import { BookOpen, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = { title: "Meus cursos | Anderson Palafoz" };

export default async function CursosPage() {
  const session = await getServerSession(authOptions);
  const userId = parseInt(session?.user?.id ?? "");
  const enrollments = !isNaN(userId) && userId > 0 ? await getUserEnrollments(userId) : [];
  const enrichedEnrollments = await Promise.all(
    enrollments.map(async (enrollment) => {
      if (!enrollment.course) return { ...enrollment, resume: null };
      try {
        return { ...enrollment, resume: await getResumeLesson(userId, enrollment.course.id) };
      } catch (error) {
        // O progresso é complementar: uma falha pontual não deve esconder
        // todos os cursos que o aluno ainda pode acessar.
        console.error("[Dashboard/Cursos] Falha ao carregar retomada do curso:", error);
        return { ...enrollment, resume: null };
      }
    }),
  );

  return (
    <main className="space-y-8">
      <header className="border-b border-border pb-6 dark:border-border">
        <span className="section-kicker">Seus cursos</span>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Meus cursos</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground dark:text-muted-foreground sm:text-base">Acompanhe seu progresso nos cursos de inglês e retome seus estudos com clareza.</p>
      </header>

      {enrollments.length === 0 ? (
        <div className="empty-state">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300"><BookOpen size={24} /></div>
          <h2 className="mt-4 text-lg font-black text-foreground dark:text-foreground">Você ainda não começou uma trilha</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground dark:text-muted-foreground">Explore o catálogo e encontre um curso alinhado ao seu nível e aos seus objetivos.</p>
          <Button asChild className="mt-6"><Link href="/cursos">Explorar cursos <ArrowRight size={17} /></Link></Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {enrichedEnrollments.map((enrollment) => {
            const percentage = Math.min(100, Math.max(0, enrollment.resume?.percentage ?? enrollment.progress ?? 0));
            const completed = Number(enrollment.progress) >= 100 || enrollment.status === "completed";
            const courseHref = enrollment.resume?.lesson
              ? `/cursos/${enrollment.course?.id}/aulas/${enrollment.resume.lesson.id}`
              : `/cursos/${enrollment.course?.id}`;
            return (
              <article key={enrollment.id} className="surface-card interactive-card flex h-full flex-col border border-border p-5 dark:border-border sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300"><BookOpen size={20} /></div>
                    <div className="min-w-0"><h2 className="break-words text-base font-black text-foreground dark:text-foreground">{enrollment.course?.title}</h2><p className="mt-1 text-xs font-bold uppercase tracking-wide text-muted-foreground dark:text-muted-foreground">{enrollment.course?.level}</p></div>
                  </div>
                  {completed && <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-success-50 px-2.5 py-1 text-[11px] font-black text-success-700 dark:bg-success-950/40 dark:text-success-300"><CheckCircle2 size={13} /> Concluído</span>}
                </div>

                {enrollment.course?.description && <p className="mt-5 line-clamp-3 text-sm leading-6 text-muted-foreground dark:text-muted-foreground">{enrollment.course.description}</p>}
                {enrollment.resume?.lesson && <p className="mt-5 rounded-lg border border-border bg-muted px-3 py-2.5 text-xs leading-5 text-muted-foreground dark:border-border dark:bg-card dark:text-muted-foreground"><span className="font-black">Retomar em:</span> <span className="break-words">{enrollment.resume.lesson.title}</span></p>}

                <div className="mt-auto pt-6">
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground dark:text-muted-foreground"><span>Progresso</span><span className="text-primary">{percentage}%</span></div>
                  <div role="progressbar" aria-label={`Progresso de ${enrollment.course?.title || "curso"}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage} className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percentage}%` }} /></div>
                  {enrollment.course && <Button asChild className="mt-5 w-full"><Link href={courseHref}>{enrollment.resume?.lesson ? "Continuar de onde parei" : enrollment.progress > 0 ? "Continuar" : "Começar"}<ArrowRight size={16} aria-hidden="true" /></Link></Button>}
                  {enrollment.course && <Button asChild variant="outline" className="mt-3 w-full"><Link href={`/dashboard/meus-cursos/${enrollment.course.id}/trilha`}>Trilha aula a aula</Link></Button>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
