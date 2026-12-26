"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Award, BarChart3, BookOpen, ChevronRight, ClipboardList, CreditCard, FileSearch, KeyRound, ListChecks, Loader, ShieldCheck, UserCheck, Users, UsersRound, type LucideIcon } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { canAccessAdminPortal, getEffectiveRole, isSuperadmin, roleLabel } from "@/lib/role-capabilities";
import { AdminSearchWidget } from "@/components/admin-search-widget";
import { StudentStyleDashboardStats } from "@/components/student-style-dashboard-stats";
import { AdminCommerceMonitor, type AdminCommerceData } from "@/components/admin-commerce-monitor";
import { AdminActionCenter } from "@/components/admin-action-center";
import { AdminCapabilityMap } from "@/components/admin-capability-map";
import { useRolePreview } from "@/components/role-preview";
import { SuperadminControlCenter } from "@/components/superadmin-control-center";

interface Stats {
  totalCourses: number;
  totalMaterials: number;
  totalArticles: number;
  totalUsers: number;
  totalEnrollments: number;
  roleCounts: {
    admin: number;
    professor: number;
    student: number;
  };
  monthlyActivity: Array<{
    month: string;
    enrollments: number;
    activeUsers: number;
    coursesCreated?: number;
  }>;
  commerce: AdminCommerceData | null;
}

function MonthlyActivityChart({ data }: { data: Stats["monthlyActivity"] }) {
  const maxValue = Math.max(1, ...data.flatMap((item) => [item.enrollments, item.coursesCreated || 0]));
  const chartHeight = 200;
  const chartWidth = 720;
  const groupWidth = data.length > 0 ? chartWidth / data.length : chartWidth;

  const chartLabel = `Gráfico de matrículas e cursos criados por mês: ${data.map((item) => `${item.month}, ${item.enrollments} matrícula(s), ${item.coursesCreated || 0} curso(s)`).join("; ")}`;
  return (
    <div className="w-full min-w-0 py-2">
      {/* Celular: lista de barras HTML com texto real a 16px. O SVG de
          720 unidades encolhia os rótulos para ~7–9px em 320–412px. */}
      <ul className="monthly-chart-mobile space-y-3 sm:hidden">
        {data.map((item, index) => (
          <li key={index} className="min-w-0">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-base font-bold text-foreground">
              <span className="uppercase">{item.month}</span>
              <span className="font-semibold text-muted-foreground">{item.enrollments} matrícula(s) · {item.coursesCreated || 0} curso(s)</span>
            </p>
            <div aria-hidden="true" className="mt-1.5 space-y-1">
              <div className="h-3 rounded bg-muted"><div className="h-3 rounded bg-brand-600" style={{ width: `${Math.max(item.enrollments > 0 ? 4 : 0, (item.enrollments / maxValue) * 100)}%` }} /></div>
              <div className="h-3 rounded bg-muted"><div className="h-3 rounded bg-muted-foreground" style={{ width: `${Math.max((item.coursesCreated || 0) > 0 ? 4 : 0, ((item.coursesCreated || 0) / maxValue) * 100)}%` }} /></div>
            </div>
          </li>
        ))}
      </ul>
      <div className="monthly-chart-desktop hidden min-w-0 sm:block" role="img" aria-label={chartLabel}>
        <svg viewBox={`0 0 ${chartWidth} ${chartHeight + 40}`} className="block w-full max-w-full h-auto">
          <line x1="0" y1={chartHeight} x2={chartWidth} y2={chartHeight} stroke="currentColor" className="text-border" strokeWidth="1" />
          {data.map((item, index) => {
            const barWidth = Math.min(26, groupWidth / 3);
            const enrHeight = (item.enrollments / maxValue) * (chartHeight - 20);
            const courseHeight = ((item.coursesCreated || 0) / maxValue) * (chartHeight - 20);

            return (
              <g key={index} transform={`translate(${index * groupWidth}, 0)`}>
                {/* Barra de Matrículas */}
                <rect
                  x={groupWidth / 2 - barWidth - 6}
                  y={chartHeight - enrHeight}
                  width={barWidth}
                  height={enrHeight}
                  rx="6"
                  className="fill-brand-600 transition-all duration-300 hover:fill-brand-700"
                />
                <text x={groupWidth / 2 - barWidth / 6} y={chartHeight - enrHeight - 6} textAnchor="middle" className="text-[16px] fill-foreground font-bold">
                  {item.enrollments > 0 ? item.enrollments : ""}
                </text>

                {/* Barra de Cursos Criados */}
                <rect
                  x={groupWidth / 2 + 6}
                  y={chartHeight - courseHeight}
                  width={barWidth}
                  height={courseHeight}
                  rx="6"
                  className="fill-muted-foreground transition-all duration-300 hover:fill-foreground"
                />
                <text x={groupWidth / 2 + barWidth + 6} y={chartHeight - courseHeight - 6} textAnchor="middle" className="text-[16px] fill-foreground font-bold">
                  {(item.coursesCreated || 0) > 0 ? item.coursesCreated : ""}
                </text>

                <text x={groupWidth / 2} y={chartHeight + 24} textAnchor="middle" className="text-[16px] fill-muted-foreground font-black uppercase tracking-wider">
                  {item.month}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center text-base font-bold text-muted-foreground sm:gap-x-8">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-md bg-primary inline-block shadow-xs" /> Matrículas Realizadas
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-md bg-muted-foreground inline-block shadow-xs" /> Cursos Criados
          </div>
        </div>
    </div>
  );
}


function AdminGroupHeading({ step, title, description }: { step: string; title: string; description: string }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0B1F3A] text-base font-black text-white">{step}</span>
      <div className="min-w-0">
        <h2 className="break-words text-xl font-black leading-tight text-foreground sm:text-2xl">{title}</h2>
        <p className="mt-1 break-words text-base leading-6 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { previewRole, visibleRole } = useRolePreview();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    const email = user?.email?.toLowerCase();
    const role = user?.role;
    const isAuthorized = canAccessAdminPortal({ email, role });

    if (!user || !isAuthorized) {
      router.replace("/login?callbackUrl=/admin");
      return;
    }

    async function fetchStats() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/admin/stats", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Não foi possível carregar as estatísticas administrativas.");
        setStats(json);
      } catch (err) {
        console.error("Error loading admin stats:", err);
        setError(err instanceof Error ? err.message : "Não foi possível carregar as estatísticas administrativas.");
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, [user, authLoading, router]);

  if (authLoading || (loading && !stats)) {
    return (
      <div role="status" aria-label="Carregando dados administrativos" className="site-shell flex flex-col items-center justify-center gap-3 px-4 py-24">
        <Loader className="animate-spin text-primary" size={36} aria-hidden="true" />
        <p className="text-base font-semibold text-muted-foreground">Carregando dados administrativos…</p>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="site-shell page-container py-12">
        <div role="alert" className="surface-card border border-primary/25 bg-primary/5 p-6 text-brand-900 dark:text-brand-100 rounded-lg">
          <h1 className="text-lg font-black">Não foi possível carregar os dados administrativos</h1>
          <p className="mt-2 break-words text-base">{error}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-base font-bold text-white hover:bg-[#8F0E15]">Tentar novamente</button>
        </div>
      </div>
    );
  }

  const effectiveRole = getEffectiveRole({ email: user?.email, role: user?.role });
  const superadmin = visibleRole === "superadmin";
  const primeiroNome = user?.name?.split(" ")[0] || null;
  const proximoPasso = !stats
    ? null
    : stats.totalCourses === 0
      ? { titulo: "Cadastre o primeiro curso", descricao: "Ainda não há curso na plataforma; sem curso, ninguém consegue se matricular.", href: "/admin/cursos", cta: "Gerenciar cursos" }
      : stats.totalEnrollments === 0
        ? { titulo: "Nenhuma matrícula ainda", descricao: `${stats.totalCourses} ${stats.totalCourses === 1 ? "curso cadastrado" : "cursos cadastrados"} aguardando os primeiros alunos. Confira a vitrine e os acessos.`, href: "/admin/usuarios", cta: "Pessoas e acessos" }
        : {
            titulo: superadmin ? "Confira pessoas, acessos e operações" : "Confira pessoas e acessos",
            descricao: `${stats.totalUsers} ${stats.totalUsers === 1 ? "pessoa cadastrada" : "pessoas cadastradas"} · ${stats.totalEnrollments} ${stats.totalEnrollments === 1 ? "matrícula" : "matrículas"} · ${stats.totalCourses} ${stats.totalCourses === 1 ? "curso" : "cursos"}.`,
            href: "/admin/usuarios",
            cta: "Pessoas e acessos",
          };
  const graficoVazio = !stats || stats.monthlyActivity.length === 0 || stats.monthlyActivity.every((item) => item.enrollments === 0 && (item.coursesCreated || 0) === 0);
  type QuickAction = { href: string; label: string; description: string; icon: LucideIcon; primary?: boolean };
  const quickActionGroups: Array<{ title: string; actions: QuickAction[] }> = [
    {
      title: "Pessoas",
      actions: [
        { href: "/admin/usuarios", label: "Pessoas e acessos", description: "Alunos, professores e permissões", icon: Users },
        { href: "/professor/alunos/diretorio", label: "Registros e ficha única", description: "Histórico completo de cada aluno", icon: FileSearch },
        ...(superadmin ? [{ href: "/admin/liberacao-acesso", label: "Liberação de acesso", description: "Aprovações pendentes", icon: KeyRound }] : []),
      ],
    },
    {
      title: "Ensino",
      actions: [
        { href: "/admin/cursos", label: "Gerenciar cursos", description: "Catálogo, aulas e ofertas", icon: BookOpen, primary: true },
        { href: "/professor/turmas-internas", label: "Turmas internas", description: "Turmas da plataforma", icon: UsersRound },
        { href: "/professor/turmas-externas/alunos", label: "Turmas e avaliações", description: "Alunos, notas e presença", icon: ClipboardList },
        { href: "/admin/certificados", label: "Certificados", description: "Emissão e verificação", icon: Award },
      ],
    },
    {
      title: "Operação",
      actions: [
        ...(superadmin ? [
          { href: "/admin/matriculas", label: "Matrículas", description: "Inscrições e vínculos", icon: UserCheck },
          { href: "/admin/cupons", label: "Stripe e cupons", description: "Pagamentos e condições especiais", icon: CreditCard },
          { href: "/admin/auditoria", label: "Auditoria", description: "Registros de ações do sistema", icon: ListChecks },
        ] : []),
        { href: "/admin/relatorios-academicos", label: "Relatórios acadêmicos", description: "Progresso e desempenho", icon: BarChart3 },
      ],
    },
  ];
  if (previewRole === "professor") {
    return (
      <div className="site-shell px-4 py-8 sm:px-6 lg:px-8">
        <div className="page-container max-w-4xl space-y-6">
          <section className="surface-card overflow-hidden rounded-lg border border-brand-100 p-6 shadow-sm dark:border-stone-800/60 sm:p-8">
            <p className="text-base font-black uppercase tracking-[0.08em] text-brand-700 dark:text-brand-200">Visualização segura · professor</p>
            <h1 className="mt-2 text-3xl font-black text-foreground">Visão de professor</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">Nesta simulação, apenas os atalhos e a hierarquia visível de um professor são exibidos. Nenhuma permissão real foi alterada e ações administrativas continuam bloqueadas no servidor.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                ["/professor", "Visão geral docente"],
                ["/professor/turmas-externas", "Turmas e alunos"],
                ["/professor/tarefas", "Tarefas e correções"],
                ["/professor/progresso-aulas", "Progresso e speaking"],
              ].map(([href, label]) => <Link key={href} href={href} className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-4 text-base font-black text-foreground shadow-sm transition hover:border-[#B5121B]/50 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">{label}</Link>)}
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="site-shell admin-dashboard-page py-4 sm:py-8">
      <div className="page-container min-w-0 space-y-6 sm:space-y-8">
        {/* Header Harmonizado com o Painel do Professor */}
        <section className="dashboard-hero admin-dashboard-hero grid min-w-0 gap-4 rounded-lg p-4 sm:p-6 xl:grid-cols-[minmax(15rem,0.5fr)_minmax(0,1.5fr)] xl:items-start">
          <div className="min-w-0 space-y-2">
            <div className="section-kicker">
              <ShieldCheck size={16} />
              {superadmin ? "Administração do site" : "Administração"}
            </div>
            <h1 className="max-w-full break-words text-[clamp(1.85rem,8.4vw,2.5rem)] font-black leading-[1.05] tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-4xl">{primeiroNome ? `Olá, ${primeiroNome}` : `Painel do ${roleLabel(visibleRole)}`}</h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
              {superadmin ? "Pagamentos, pessoas, blog, materiais e operações acadêmicas num lugar só." : "Pessoas, cursos, turmas, avaliações, certificados e moderação num lugar só."}
            </p>
          </div>
          <div className="relative z-[1] min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-black uppercase tracking-[0.08em] text-foreground">Ações frequentes</h2>
              <span className="hidden text-base text-muted-foreground sm:block">Atalhos do dia a dia</span>
            </div>
            <div className="mt-3 grid min-w-0 auto-rows-fr gap-4 md:grid-cols-3">
              {quickActionGroups.map((group) => (
                <section key={group.title} aria-label={group.title} className="flex min-w-0 flex-col">
                  <h3 className="mb-2 flex items-center gap-2 text-base font-black text-[#0B1F3A] dark:text-blue-200">
                    <span aria-hidden="true" className="h-4 w-1 rounded-sm bg-[#B5121B]" />
                    {group.title}
                  </h3>
                  <div className="flex-1 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                    {group.actions.map((action, index) => {
                      const Icon = action.icon;
                      return (
                        <Link
                          key={action.href}
                          href={action.href}
                          className={`group flex min-h-14 min-w-0 items-center gap-3 px-3 py-2.5 text-left transition hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#B5121B] ${index > 0 ? "border-t border-border" : ""}`}
                        >
                          <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${action.primary ? "bg-[#B5121B] text-white" : "bg-[#0B1F3A]/5 text-[#0B1F3A] dark:bg-white/10 dark:text-blue-100"}`}>
                            <Icon size={20} strokeWidth={2.2} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block break-normal text-base font-black leading-tight text-foreground [hyphens:none]">{action.label}</span>
                            <span className="mt-0.5 block break-words text-base leading-snug text-muted-foreground">{action.description}</span>
                          </span>
                          <ChevronRight aria-hidden="true" size={18} className="shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-[#B5121B]" />
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </section>

        <nav aria-label="Ir para uma área do painel" className="flex min-w-0 flex-wrap gap-2">
          {[["#admin-atencao", "Atenção"], ["#admin-pessoas", "Pessoas e acessos"], ["#admin-ensino", "Ensino"], ...(superadmin ? [["#admin-comercio", "Comércio"]] : []), ["#admin-sistema", "Sistema"]].map(([href, label]) => (
            <a key={href} href={href} className="inline-flex min-h-11 items-center rounded-lg border border-border bg-card px-4 py-2 text-base font-black text-foreground transition hover:border-[#B5121B]/50 hover:text-[#B5121B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] dark:hover:text-brand-300">{label}</a>
          ))}
        </nav>

        <section id="admin-atencao" aria-label="Atenção e pendências" className="min-w-0 scroll-mt-24 space-y-4 sm:space-y-6">
          <AdminGroupHeading step="1" title="Atenção e pendências" description="Primeiro o que espera decisão sua: próximo passo, filas e moderação." />
        {proximoPasso && (
          <section aria-label="Seu próximo passo" className="flex min-w-0 flex-col gap-4 rounded-lg border-l-8 border-l-[#B5121B] on-brand bg-[#0B1F3A] p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="min-w-0">
              <p className="text-base font-black uppercase tracking-[0.08em] text-white/85">Seu próximo passo</p>
              <h2 className="mt-1 break-words text-xl font-black leading-snug text-white sm:text-2xl">{proximoPasso.titulo}</h2>
              <p className="mt-1 break-words text-base leading-6 text-white/85">{proximoPasso.descricao}</p>
            </div>
            <Link href={proximoPasso.href} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1F3A]">
              {proximoPasso.cta} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
        )}

        <AdminActionCenter />
        </section>

        <section id="admin-pessoas" aria-label="Pessoas e acessos" className="min-w-0 scroll-mt-24 space-y-4 sm:space-y-6">
          <AdminGroupHeading step="2" title="Pessoas e acessos" description="Encontre uma pessoa ou curso sem sair do painel." />
          <div className="space-y-4 rounded-lg p-4 surface-card sm:p-8">
            <h2 className="text-xl font-black text-foreground flex items-center gap-2">
              <Users className="text-primary" size={22} />
              Busca Administrativa Rápida
            </h2>
            <p className="text-base text-muted-foreground">
              Encontre alunos, professores e cursos por nome, e-mail ou título do curso.
            </p>
            <AdminSearchWidget />
          </div>
        </section>

        <section id="admin-ensino" aria-label="Ensino" className="min-w-0 scroll-mt-24 space-y-4 sm:space-y-6">
          <AdminGroupHeading step="3" title="Ensino" description="Números da operação e evolução mês a mês." />
        {/* Cards de KPIs em estilo alinhado com a área do aluno */}
        <StudentStyleDashboardStats
          coursesCount={stats?.totalCourses || 0}
          studentsCount={stats?.roleCounts?.student || 0}
          materialsCount={stats?.totalMaterials || 0}
          enrollmentsCount={stats?.totalEnrollments || 0}
          isLoading={loading}
          links={{ coursesCount: "/admin/cursos", studentsCount: "/admin/usuarios", materialsCount: "/admin/materiais", enrollmentsCount: superadmin ? "/admin/matriculas" : "/admin/relatorios-academicos" }}
          contextLabel="Administração da plataforma"
          contextDescription="Eu acompanho aqui cursos, alunos, materiais e matrículas — cada número abre a fila dele."
        />

          <div className="space-y-4 rounded-lg p-4 surface-card sm:p-8">
            <h2 className="text-xl font-black text-foreground flex items-center gap-2">
              <BarChart3 className="text-primary" size={22} />
              Evolução de Matrículas e Cursos Criados
            </h2>
            <p className="text-base text-muted-foreground">
              Eu acompanho aqui, mês a mês, a conversão de alunos e a produção acadêmica.
            </p>
            {graficoVazio ? (
              <div className="empty-state p-6 text-center sm:p-8">
                <h3 className="text-lg font-black text-foreground">Sem movimentação registrada ainda</h3>
                <p className="mx-auto mt-2 max-w-md text-base leading-6 text-muted-foreground">Quando houver matrículas ou cursos criados, a evolução mês a mês aparece aqui.</p>
                <Link href="/admin/cursos" className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 sm:w-auto">Gerenciar cursos <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
            ) : (
              <MonthlyActivityChart data={stats?.monthlyActivity || []} />
            )}
          </div>
        </section>

        {superadmin && <AdminGroupHeading step="4" title="Comércio" description="Vendas, faturamento e matrículas pagas." />}
        {superadmin && <div id="admin-comercio" className="surface-card scroll-mt-24 p-4 sm:p-8 rounded-lg space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-black text-foreground flex items-center gap-2"><Award className="text-brand-600" size={22} /> Monitor de Comércio e Faturamento</h2>
          </div>
          <p className="text-base text-muted-foreground">Acompanhe o status do Stripe, faturamento consolidado, cupons ativos e transações recentes.</p>
          <AdminCommerceMonitor data={stats?.commerce || {
            commerceAvailable: false,
            salesSummary: { totalPurchases: 0, totalRevenue: 0, currency: "BRL", revenueBasis: "unavailable", uniqueBuyers: 0, totalEnrollments: 0 },
            topSellingCourses: [], recentPurchases: [], recentEnrollments: []
          }} />
        </div>}

        <section id="admin-sistema" aria-label="Sistema e papéis" className="min-w-0 scroll-mt-24 space-y-4 sm:space-y-6">
          <AdminGroupHeading step={superadmin ? "5" : "4"} title="Sistema e papéis" description="Controles exclusivos e o mapa de quem pode fazer o quê — referência, não tarefa do dia." />
        {superadmin && <SuperadminControlCenter />}
          <details className="group min-w-0 rounded-lg border border-border bg-card">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-black text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]"><span>Mapa de capacidades por papel (referência)</span><span aria-hidden="true" className="text-base font-black text-[#B5121B] transition group-open:rotate-45 dark:text-brand-300">+</span></summary>
            <div className="border-t border-border p-3 sm:p-4">
              <AdminCapabilityMap isSuperadmin={superadmin} />
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}
