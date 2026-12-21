import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { GraduationCap, ArrowRight } from "lucide-react";
import { getTeacherDashboardData, getTeacherCourses, getTeacherStudents, getTeacherMaterials, getTeacherPendencias, getTeacherCourseContexts } from "@/lib/teacher";
import { ProfessorPendenciasHoje, ProfessorCourseContexts } from "@/components/professor-pendencias-hoje";
import { TeacherMaterialsZipExport } from "@/components/teacher-materials-zip-export";
import { TeacherSearchWidget } from "@/components/teacher-search-widget";
import { ProfessorSummaryDashboard } from "@/components/professor-summary-dashboard";
import { ProfessorCoursesTrashManager } from "@/components/professor-courses-trash-manager";
import { ProfessorCoursesList } from "@/components/professor-courses-list";
import { StudentStyleDashboardStats } from "@/components/student-style-dashboard-stats";
import { authOptions } from "@/lib/auth";
import { roleLabel } from "@/lib/status-labels";
import { canAccessProfessorPortal, type StoredRole } from "@/lib/role-capabilities";

export const metadata = {
  title: "Painel do Professor | Anderson Palafoz",
  description: "Seus cursos, alunos, materiais e atividades, num lugar só.",
};

export default async function TeacherDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || !canAccessProfessorPortal({ email: session.user.email, role: session.user.role as StoredRole })) redirect("/login?callbackUrl=/professor");
  const teacherEmail = session.user.email ?? undefined;
  const [data, allCourses, allStudents, allMaterials, pendencias, courseContexts] = await Promise.all([
    getTeacherDashboardData(teacherEmail),
    getTeacherCourses(teacherEmail),
    getTeacherStudents(teacherEmail),
    getTeacherMaterials(teacherEmail),
    getTeacherPendencias(teacherEmail),
    getTeacherCourseContexts(teacherEmail),
  ]);

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-6 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="page-container space-y-6">
        {/* Header */}
        <section className="dashboard-hero grid gap-6 rounded-3xl p-6 sm:p-8 xl:grid-cols-[minmax(0,1fr)_minmax(23rem,0.86fr)] xl:items-center">
          <div className="space-y-2">
            <div className="section-kicker">
              <GraduationCap size={16} aria-hidden="true" />
              Área Acadêmica do Professor
            </div>
            <h1 className="text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Painel do Professor</h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground sm:text-base">
              Aqui ficam seus cursos, seus alunos e seus materiais — e o que precisa da sua atenção hoje.
            </p>
          </div>
          <div className="relative z-[1] rounded-2xl border border-white/70 bg-card/70 p-4 shadow-sm backdrop-blur dark:border-white/10 dark:bg-background/20">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground dark:text-muted-foreground">Organize por área</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
              <Link href="/professor/cursos" className="group rounded-xl border border-border bg-muted/60 dark:border-border dark:bg-background p-3 transition hover:border-primary/25 hover:bg-card">
                <span className="text-sm font-black text-foreground dark:text-foreground">Cursos</span>
                <span className="mt-1 block text-xs text-muted-foreground dark:text-muted-foreground">Criar, editar e publicar conteúdo</span>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary">Gerenciar <ArrowRight size={13} aria-hidden="true" /></span>
              </Link>
              <Link href="/professor/turmas-internas" className="group rounded-xl border border-border bg-muted/60 dark:border-border dark:bg-background p-3 transition hover:border-primary/25 hover:bg-card">
                <span className="text-sm font-black text-foreground dark:text-foreground">Turmas internas</span>
                <span className="mt-1 block text-xs text-muted-foreground dark:text-muted-foreground">Oferta, agenda e progresso</span>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary">Abrir área <ArrowRight size={13} aria-hidden="true" /></span>
              </Link>
              <Link href="/professor/turmas-externas" className="group rounded-xl border border-border bg-muted/60 dark:border-border dark:bg-background p-3 transition hover:border-primary/25 hover:bg-card">
                <span className="text-sm font-black text-foreground dark:text-foreground">Turmas externas</span>
                <span className="mt-1 block text-xs text-muted-foreground dark:text-muted-foreground">Instituições, alunos e registros</span>
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary">Abrir área <ArrowRight size={13} aria-hidden="true" /></span>
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 border-t border-border/60 pt-3 text-xs font-semibold text-muted-foreground dark:text-muted-foreground">
              <Link href="/professor/alunos" className="hover:text-primary">Alunos</Link>
              <Link href="/professor/alunos/diretorio" className="hover:text-primary">Diretório e ficha única</Link>
              <Link href="/professor/progresso-aulas" className="hover:text-primary">Aulas e speaking</Link>
              <Link href="/professor/tarefas" className="hover:text-primary">Tarefas</Link>
              <Link href="/professor/certificados" className="hover:text-primary">Certificados</Link>
            </div>
          </div>
        </section>

        <ProfessorPendenciasHoje pendencias={pendencias} />

        <ProfessorCourseContexts groups={courseContexts} />

        {/* Painel Estatístico Estilo Dashboard do Aluno */}
        <StudentStyleDashboardStats
          coursesCount={data.stats.totalCourses}
          studentsCount={data.stats.totalStudents}
          materialsCount={data.stats.totalMaterials}
          enrollmentsCount={data.stats.totalEnrollments}
          contextLabel="Visão docente"
          contextDescription="Acompanhe o alcance dos seus cursos, a produção de materiais e as matrículas ativas."
        />

        {/* Motor de Busca Acadêmica do Professor */}
        <TeacherSearchWidget courses={allCourses} students={allStudents} />

        {/* Painel de Resumo: Dúvidas Pendentes e Médias por Turma */}
        <ProfessorSummaryDashboard />

        <TeacherMaterialsZipExport
          materials={allMaterials.map((material) => ({
            id: material.id,
            title: material.title,
            category: material.category,
            level: material.level,
            fileUrl: material.fileUrl,
          }))}
        />

        <ProfessorCoursesTrashManager
          initialCourses={allCourses.map((c) => ({
            id: c.id,
            title: c.title,
            level: c.level,
            category: c.category,
          }))}
        />

        {/* Seções de Conteúdo Recente */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Lista de Cursos com Paginação e Ações Rápidas */}
          <ProfessorCoursesList initialCourses={allCourses.map((course) => ({
            id: course.id,
            title: course.title,
            level: course.level,
            category: course.category,
            modules: course.modules ?? 0,
            isFree: course.isFree ?? true,
            price: Number(course.price ?? 0),
          }))} />

          {/* Materiais Recentes */}
          <div className="surface-card space-y-6 p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-foreground dark:text-foreground">Biblioteca de Materiais</h2>
              <Link href="/materiais" className="text-primary hover:text-primary font-semibold text-sm flex items-center gap-1">
                Ver biblioteca <ArrowRight size={16} />
              </Link>
            </div>
            <div className="space-y-4">
              {data.recentMaterials.length === 0 ? (
                <div className="empty-state"><p className="text-sm text-muted-foreground dark:text-muted-foreground">Nenhum material cadastrado ainda.</p></div>
              ) : (
                data.recentMaterials.map((material) => (
                  <div key={material.id} className="rounded-2xl border border-border dark:border-border bg-muted/60 dark:bg-background p-4 flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-foreground dark:text-foreground">{material.title}</h3>
                      <p className="text-xs text-muted-foreground dark:text-muted-foreground">{material.category} • Nível {material.level}</p>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-muted text-foreground dark:text-foreground">
                      {material.downloads} downloads
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Alunos Recentes */}
        <div className="surface-card space-y-6 p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-foreground dark:text-foreground">Alunos Ativos Recentes</h2>
            <Link href="/professor/alunos" className="text-primary hover:text-primary font-semibold text-sm flex items-center gap-1">
              Revisar solicitações <ArrowRight size={16} />
            </Link>
          </div>
          <div className="space-y-3 md:hidden">
            {data.recentStudents.length === 0 ? <div className="empty-state">Nenhum aluno ativo no momento.</div> : data.recentStudents.map((student) => (
              <article key={student.id} className="rounded-2xl border border-border dark:border-border bg-background p-4 shadow-sm">
                <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-black text-primary dark:border-border dark:bg-card dark:text-brand-300">{(student.name || student.email || "?").slice(0, 1).toUpperCase()}</div><div className="min-w-0 flex-1"><p className="truncate font-bold text-foreground dark:text-foreground">{student.name || "Aluno sem nome"}</p><p className="truncate text-xs text-muted-foreground dark:text-muted-foreground">{student.email}</p></div><span className="rounded-full bg-primary/5 px-2 py-1 text-[10px] font-black text-primary">{roleLabel(student.role)}</span></div>
                <p className="mt-3 text-[11px] text-muted-foreground dark:text-muted-foreground">Último acesso: {new Date(student.lastSignedIn).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}</p>
              </article>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm text-muted-foreground dark:text-muted-foreground">
              <thead className="border-b border-border dark:border-border text-xs uppercase text-muted-foreground dark:text-muted-foreground font-semibold">
                <tr>
                  <th className="pb-3">Nome</th>
                  <th className="pb-3">E-mail</th>
                  <th className="pb-3">Função</th>
                  <th className="pb-3">Último Acesso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {data.recentStudents.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-muted-foreground dark:text-muted-foreground">Nenhum aluno ativo no momento.</td>
                  </tr>
                ) : (
                  data.recentStudents.map((student) => (
                    <tr key={student.id}>
                      <td className="py-4 font-medium text-foreground dark:text-foreground">{student.name || "Aluno sem nome"}</td>
                      <td className="py-4">{student.email}</td>
                      <td className="py-4 text-xs font-bold text-primary">{roleLabel(student.role)}</td>
                      <td className="py-4">
                        {new Date(student.lastSignedIn).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
