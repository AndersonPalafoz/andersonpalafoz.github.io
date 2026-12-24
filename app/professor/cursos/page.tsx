import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { getTeacherCourses } from "@/lib/teacher";
import { TeacherCourseStudio } from "@/components/teacher-course-studio";

export const metadata = {
  title: "Cursos do Professor | Anderson Palafoz",
  description: "Criação e organização de cursos sob responsabilidade docente.",
};

export default async function ProfessorCoursesPage() {
  // Guarda de verdade no servidor: requireTeacherOrAdmin relê a conta no
  // banco e exige papel docente/admin, conta aprovada, não excluída e sem
  // senha temporária pendente. Só olhar o papel gravado na sessão deixava
  // professor pendente/recusado entrar — e a listagem caía no fail-open.
  const session = await requireTeacherOrAdmin();
  if (!session) {
    redirect("/login?callbackUrl=/professor/cursos");
  }

  const courses = await getTeacherCourses(session.user.email ?? undefined);

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="page-container space-y-8">
        <header className="dashboard-hero rounded-lg p-5 sm:p-8">
          <Link href="/professor" className="mb-3 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:underline"><ArrowLeft size={16} aria-hidden="true" /> Voltar ao painel do professor</Link>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="section-kicker">Seus cursos</p>
              <h1 className="mt-2 flex flex-wrap items-center gap-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl"><BookOpen className="shrink-0 text-primary" size={32} aria-hidden="true" /> Meus cursos</h1>
              <p className="mt-2 max-w-2xl text-base leading-6 text-muted-foreground dark:text-muted-foreground">Crie e acompanhe cursos sob sua responsabilidade. A lixeira e as ações permanecem restritas aos seus próprios cursos.</p>
            </div>
            <span className="self-start rounded-lg border border-border bg-muted px-3 py-2 text-xs font-bold text-primary dark:border-border dark:bg-card dark:text-brand-300 sm:self-auto">{courses.length} {courses.length === 1 ? "curso" : "cursos"} no seu escopo</span>
          </div>
        </header>
        <TeacherCourseStudio initialCourses={courses.map((course) => ({ id: course.id, title: course.title, level: course.level, category: course.category, modules: course.modules ?? 0 }))} />
      </div>
    </main>
  );
}
