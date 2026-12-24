import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { GraduationCap, ArrowRight, Library, Users } from "lucide-react";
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
import { totalPendencias } from "@/lib/teacher-pendencias";
import { EmptyState } from "@/components/empty-state";
import { canAccessProfessorPortal, type StoredRole } from "@/lib/role-capabilities";

export const metadata = {
  title: "Painel do Professor | Anderson Palafoz",
  description: "Seus cursos, alunos, materiais e atividades, num lugar só.",
};

export default async function TeacherDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || !canAccessProfessorPortal({ email: session.user.email, role: session.user.role as StoredRole })) redirect("/login?callbackUrl=/professor");
  const teacherEmail = session.user.email ?? undefined;
  // Resiliência igual à do dashboard do aluno: falha de uma consulta não
  // derruba a página inteira nem deixa o skeleton infinito; o que falhou
  // cai para estado vazio honesto, com aviso visível abaixo.
  const resultados = await Promise.allSettled([
    getTeacherDashboardData(teacherEmail),
    getTeacherCourses(teacherEmail),
    getTeacherStudents(teacherEmail),
    getTeacherMaterials(teacherEmail),
    getTeacherPendencias(teacherEmail),
    getTeacherCourseContexts(teacherEmail),
  ]);
  const dadosFalharam = resultados.some((r) => r.status === "rejected");
  resultados.forEach((r, i) => { if (r.status === "rejected") console.error(`[Professor] Falha na consulta ${i + 1}:`, r.reason); });
  const data: Awaited<ReturnType<typeof getTeacherDashboardData>> = resultados[0].status === "fulfilled" ? resultados[0].value : { stats: { totalCourses: 0, totalStudents: 0, totalMaterials: 0, totalActivities: 0, totalEnrollments: 0 }, recentCourses: [], recentMaterials: [], recentActivities: [], recentStudents: [] };
  const allCourses = resultados[1].status === "fulfilled" ? resultados[1].value : [];
  const allStudents = resultados[2].status === "fulfilled" ? resultados[2].value : [];
  const allMaterials = resultados[3].status === "fulfilled" ? resultados[3].value : [];
  const pendencias = resultados[4].status === "fulfilled" ? resultados[4].value : [];
  const courseContexts = resultados[5].status === "fulfilled" ? resultados[5].value : [];

  const primeiroNome = session.user.name?.split(" ")[0] || "professor(a)";
  const totalPend = totalPendencias(pendencias);
  const primeiraPendencia = pendencias[0];
  const proximoPasso = primeiraPendencia
    ? { href: primeiraPendencia.href, cta: `Resolver: ${primeiraPendencia.label.toLowerCase()} (${primeiraPendencia.count})` }
    : allCourses.length === 0
      ? { href: "/professor/cursos", cta: "Criar seu primeiro curso" }
      : { href: "/professor/turmas-internas", cta: "Abrir turmas internas" };

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-6 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="page-container space-y-6">
        {dadosFalharam && (
          <p role="alert" className="rounded-lg border border-warn-300 bg-warn-50 px-4 py-3 text-base font-semibold text-warn-900 dark:border-warn-900/60 dark:bg-warn-950/40 dark:text-warn-200">
            Alguns dados não carregaram agora. O que aparece abaixo pode estar incompleto — atualize a página em instantes.
          </p>
        )}
        {/* Header */}
        <section className="dashboard-hero grid gap-6 rounded-lg p-6 sm:p-8 xl:grid-cols-[minmax(0,1fr)_minmax(23rem,0.86fr)] xl:items-center">
          <div className="space-y-2">
            <div className="section-kicker">
              <GraduationCap size={16} aria-hidden="true" />
              Área Acadêmica do Professor
            </div>
            <h1 className="break-words text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Olá, {primeiroNome}</h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground dark:text-muted-foreground">
              {totalPend > 0
                ? `Painel do Professor — você tem ${totalPend} ${totalPend === 1 ? "item aguardando" : "itens aguardando"} sua atenção hoje.`
                : "Painel do Professor — nada aguardando você agora. Seus cursos, alunos e materiais ficam aqui."}
            </p>
            <Link href={proximoPasso.href} className="inline-flex min-h-11 max-w-full items-center justify-center gap-2 break-words rounded-lg bg-[#B5121B] px-5 py-3 text-center text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">
              {proximoPasso.cta} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="relative z-[1] min-w-0 rounded-lg border border-border bg-card p-4 shadow-sm dark:border-border">
            <p className="text-base font-black uppercase tracking-[0.08em] text-muted-foreground dark:text-muted-foreground">Organize por área</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
              <Link href="/professor/cursos" className="group rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background p-3 transition hover:border-primary/25 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">
                <span className="text-base font-black text-foreground dark:text-foreground">Cursos</span>
                <span className="mt-1 block break-words text-base leading-6 text-muted-foreground dark:text-muted-foreground">Criar, editar e publicar conteúdo</span>
                <span className="mt-2 inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary">Gerenciar <ArrowRight size={13} aria-hidden="true" /></span>
              </Link>
              <Link href="/professor/turmas-internas" className="group rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background p-3 transition hover:border-primary/25 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">
                <span className="text-base font-black text-foreground dark:text-foreground">Turmas internas</span>
                <span className="mt-1 block break-words text-base leading-6 text-muted-foreground dark:text-muted-foreground">Oferta, agenda e progresso</span>
                <span className="mt-2 inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary">Abrir área <ArrowRight size={13} aria-hidden="true" /></span>
              </Link>
              <Link href="/professor/turmas-externas" className="group rounded-lg border border-border bg-muted/60 dark:border-border dark:bg-background p-3 transition hover:border-primary/25 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">
                <span className="text-base font-black text-foreground dark:text-foreground">Turmas externas</span>
                <span className="mt-1 block break-words text-base leading-6 text-muted-foreground dark:text-muted-foreground">Instituições, alunos e registros</span>
                <span className="mt-2 inline-flex min-h-11 items-center gap-1 text-base font-bold text-primary">Abrir área <ArrowRight size={13} aria-hidden="true" /></span>
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-border/60 pt-2 text-base font-semibold text-muted-foreground dark:text-muted-foreground">
              <Link href="/professor/alunos" className="inline-flex min-h-11 items-center hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">Alunos</Link>
              <Link href="/professor/alunos/diretorio" className="inline-flex min-h-11 items-center hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">Diretório e ficha única</Link>
              <Link href="/professor/progresso-aulas" className="inline-flex min-h-11 items-center hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">Aulas e speaking</Link>
              <Link href="/professor/tarefas" className="inline-flex min-h-11 items-center hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">Tarefas</Link>
              <Link href="/professor/writing" className="inline-flex min-h-11 items-center hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">Writing</Link>
              <Link href="/professor/pilotos" className="inline-flex min-h-11 items-center hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">Pilotos (molde)</Link>
              <Link href="/professor/certificados" className="inline-flex min-h-11 items-center hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">Certificados</Link>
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-foreground dark:text-foreground">Biblioteca de Materiais</h2>
              <Link href="/materiais" className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">
                Ver biblioteca <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="space-y-4">
              {data.recentMaterials.length === 0 ? (
                <EmptyState
                  icon={<Library size={22} aria-hidden="true" />}
                  title="Nenhum material cadastrado ainda"
                  description="Cadastre o primeiro material para ele aparecer aqui e na biblioteca dos alunos."
                  action={<Link href="/professor/materiais" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Adicionar material <ArrowRight size={16} aria-hidden="true" /></Link>}
                />
              ) : (
                data.recentMaterials.map((material) => (
                  <div key={material.id} className="flex flex-col gap-3 rounded-lg border border-border bg-muted/60 p-4 dark:border-border dark:bg-background sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-foreground dark:text-foreground">{material.title}</h3>
                      <p className="break-words text-base text-muted-foreground dark:text-muted-foreground">{material.category} • Nível {material.level}</p>
                    </div>
                    <span className="shrink-0 self-start rounded-lg bg-muted px-3 py-1.5 text-base font-semibold text-foreground dark:text-foreground sm:self-center">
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-foreground dark:text-foreground">Alunos Ativos Recentes</h2>
            <Link href="/professor/alunos" className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:text-[#8F0E15] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">
              Revisar solicitações <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {data.recentStudents.length === 0 && (
            <EmptyState
              icon={<Users size={22} aria-hidden="true" />}
              title="Nenhum aluno ativo no momento"
              description="Quando um aluno for aprovado e acessar a plataforma, ele aparece aqui. Confira as solicitações aguardando você."
              action={<Link href="/professor/alunos" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Ver solicitações de alunos <ArrowRight size={16} aria-hidden="true" /></Link>}
            />
          )}
          {data.recentStudents.length > 0 && <div className="space-y-3 md:hidden">
            {data.recentStudents.map((student) => (
              <article key={student.id} className="rounded-lg border border-border dark:border-border bg-background p-4 shadow-sm">
                <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-muted font-black text-primary dark:border-border dark:bg-card dark:text-brand-300">{(student.name || student.email || "?").slice(0, 1).toUpperCase()}</div><div className="min-w-0 flex-1"><p className="break-words font-bold text-foreground dark:text-foreground">{student.name || "Aluno sem nome"}</p><p className="break-all text-base text-muted-foreground dark:text-muted-foreground">{student.email}</p></div><span className="shrink-0 rounded-lg bg-primary/5 px-2 py-1 text-base font-black text-primary">{roleLabel(student.role)}</span></div>
                <p className="mt-3 text-base text-muted-foreground dark:text-muted-foreground">Último acesso: {new Date(student.lastSignedIn).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}</p>
              </article>
            ))}
          </div>}
          {data.recentStudents.length > 0 && <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm text-muted-foreground dark:text-muted-foreground">
              <caption className="sr-only">Alunos ativos recentes: nome, e-mail, função e último acesso</caption>
              <thead className="border-b border-border dark:border-border text-xs uppercase text-muted-foreground dark:text-muted-foreground font-semibold">
                <tr>
                  <th scope="col" className="pb-3">Nome</th>
                  <th scope="col" className="pb-3">E-mail</th>
                  <th scope="col" className="pb-3">Função</th>
                  <th scope="col" className="pb-3">Último Acesso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {data.recentStudents.map((student) => (
                    <tr key={student.id}>
                      <td className="break-words py-4 pr-3 font-medium text-foreground dark:text-foreground">{student.name || "Aluno sem nome"}</td>
                      <td className="break-all py-4 pr-3">{student.email}</td>
                      <td className="py-4 text-xs font-bold text-primary">{roleLabel(student.role)}</td>
                      <td className="py-4">
                        {new Date(student.lastSignedIn).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>}
        </div>
      </div>
    </main>
  );
}
