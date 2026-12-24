import Link from "next/link";
import { ArrowLeft, ListOrdered } from "lucide-react";
import { StudentCourseTrail } from "@/components/student-course-trail";

export const metadata = {
  title: "Trilha do curso | Anderson Palafoz",
  description: "Suas sessões aula a aula, materiais e atividades do curso.",
};

export default async function StudentCourseTrailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const courseId = Number((await params).id);
  return (
    <main className="space-y-8">
      <header className="dashboard-hero rounded-lg p-5 sm:p-8">
        <Link
          href="/dashboard/cursos"
          className="mb-3 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:underline"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Voltar aos meus cursos
        </Link>
        <p className="section-kicker">Seu curso</p>
        <h1 className="mt-2 flex flex-wrap items-center gap-3 text-3xl font-black tracking-tight sm:text-4xl">
          <ListOrdered className="shrink-0 text-primary" size={32} aria-hidden="true" />
          Trilha aula a aula
        </h1>
        <p className="mt-2 max-w-3xl text-base leading-6 text-muted-foreground">
          Cada sessão mostra o objetivo, os materiais para antes, durante e depois, e as
          atividades atribuídas pelo professor.
        </p>
      </header>
      {Number.isInteger(courseId) && courseId > 0 ? (
        <StudentCourseTrail courseId={courseId} />
      ) : (
        <p className="surface-card p-5 text-base font-bold">Curso inválido.</p>
      )}
    </main>
  );
}
