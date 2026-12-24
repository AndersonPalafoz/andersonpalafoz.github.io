import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { ArrowLeft, ListOrdered } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { canAccessProfessorPortal, type StoredRole } from "@/lib/role-capabilities";
import { CourseTrailEditor } from "@/components/course-trail-editor";

export const metadata = {
  title: "Trilha aula a aula | Anderson Palafoz",
  description: "Editor de sessões, plano de aula e roteiro do curso.",
};

export default async function ProfessorCourseTrailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const courseId = Number((await params).id);
  const session = await getServerSession(authOptions);
  if (
    !session?.user ||
    !canAccessProfessorPortal({ email: session.user.email, role: session.user.role as StoredRole })
  ) {
    redirect(`/login?callbackUrl=/professor/cursos/${courseId}/trilha`);
  }
  if (!Number.isInteger(courseId) || courseId <= 0) {
    redirect("/professor/cursos");
  }

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background sm:px-6 lg:px-8">
      <div className="page-container space-y-8">
        <header className="dashboard-hero rounded-lg p-5 sm:p-8">
          <Link
            href="/professor/cursos"
            className="mb-3 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:underline"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Voltar aos meus cursos
          </Link>
          <p className="section-kicker">Trilha do curso</p>
          <h1 className="mt-2 flex flex-wrap items-center gap-3 text-3xl font-black tracking-tight sm:text-4xl">
            <ListOrdered className="shrink-0 text-primary" size={32} aria-hidden="true" />
            Aula a aula, sessão a sessão
          </h1>
          <p className="mt-2 max-w-3xl text-base leading-6 text-muted-foreground">
            Monte as sessões com objetivo, plano de aula e roteiro. Material do professor e
            gabarito ficam só nesta camada; o aluno vê apenas sessões prontas, o objetivo dele,
            os materiais dele e as atividades ligadas.
          </p>
        </header>
        <CourseTrailEditor courseId={courseId} />
      </div>
    </main>
  );
}
