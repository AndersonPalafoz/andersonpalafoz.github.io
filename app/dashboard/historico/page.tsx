'use client';

import { useEffect, useMemo, useState } from "react";
import { Award, BarChart3, CalendarCheck, TrendingUp, Filter, Calendar, Download, AlertTriangle, CheckCircle2, BookOpen, Cloud } from "lucide-react";
import { toast } from "sonner";
import { Line, LineChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, TooltipProps, XAxis, YAxis } from "recharts";
import { mergeAcademicTimelines, AcademicComparisonPoint } from "@/lib/academic-comparison";
import { countAttendanceByPolicy } from "@/lib/attendance-rule";

interface TimelinePoint {
  month: string;
  monthKey: string;
  averageGrade: number | null;
  gradeCount: number;
  attendanceRate: number | null;
  attendancePresent: number;
  attendanceTotal: number;
}

interface GradeRecord {
  score: number | null;
  submittedAt: string | null;
  activityTitle: string;
  courseTitle: string;
}

interface AttendanceRecord {
  status: string;
  recordedAt: string;
  sessionTitle: string;
  excusedPolicy?: string;
}

type AcademicTooltipProps = TooltipProps<number | string, string> & {
  metric: "grade" | "attendance";
};

function AcademicTooltip({ active, payload, metric }: AcademicTooltipProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as AcademicComparisonPoint | undefined;
  if (!point) return null;

  return (
    <div className="min-w-[190px] rounded-xl border border-border bg-white p-3 shadow-xl dark:border-border dark:bg-card">
      <p className="text-xs font-black uppercase tracking-wide text-muted-foreground">{point.month} · {point.monthKey}</p>
      {metric === "grade" ? (
        <>
          <p className="mt-2 text-lg font-black text-primary">{point.averageGrade === null ? "Sem nota" : `${point.averageGrade.toFixed(1)} pts`}</p>
          <p className="mt-1 text-xs text-muted-foreground">Média de {point.gradeCount} avaliação(ões) com nota.</p>
          {point.classAverageGrade !== null && <p className="mt-1 text-xs font-semibold text-muted-foreground">Média da turma: {point.classAverageGrade.toFixed(1)} pts</p>}
        </>
      ) : (
        <>
          <p className="mt-2 text-lg font-black text-success-700">{point.attendanceRate === null ? "Sem chamada" : `${point.attendanceRate}%`}</p>
          <p className="mt-1 text-xs text-muted-foreground">{point.attendancePresent} {point.attendancePresent === 1 ? "presença" : "presenças"} em {point.attendanceTotal} {point.attendanceTotal === 1 ? "registro" : "registros"}.</p>
          {point.classAttendanceRate !== null && <p className="mt-1 text-xs font-semibold text-muted-foreground">Média da turma: {point.classAttendanceRate}%</p>}
        </>
      )}
    </div>
  );
}

export default function HistoricoAcademicoPage() {
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [classTimeline, setClassTimeline] = useState<TimelinePoint[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<string>("all");

  useEffect(() => {
    const loadHistory = async () => {
      try {
        setLoadError(null);
        const response = await fetch("/api/dashboard/historico", { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Não foi possível carregar o histórico.");
        setTimeline(payload.timeline);
        setClassTimeline(payload.classTimeline || []);
        setGrades(payload.grades);
        setAttendance(payload.attendance);
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Não foi possível carregar o histórico.";
        setLoadError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    };
    void loadHistory();
  }, []);

  const filteredTimeline = useMemo(() => {
    if (selectedSemester === "all") return timeline;
    return timeline.filter((point) => {
      if (!point.monthKey) return true;
      const [year, monthStr] = point.monthKey.split("-");
      const month = Number(monthStr);
      const sem = month <= 6 ? `${year}.1` : `${year}.2`;
      return sem === selectedSemester;
    });
  }, [timeline, selectedSemester]);

  const filteredGrades = useMemo(() => {
    if (selectedSemester === "all") return grades;
    return grades.filter((g) => {
      if (!g.submittedAt) return true;
      const d = new Date(g.submittedAt);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const sem = month <= 6 ? `${year}.1` : `${year}.2`;
      return sem === selectedSemester;
    });
  }, [grades, selectedSemester]);

  const gradeAverage = useMemo(() => {
    const scored = filteredGrades.filter((grade) => grade.score !== null).map((grade) => grade.score as number);
    return scored.length ? (scored.reduce((sum, score) => sum + score, 0) / scored.length).toFixed(1) : "—";
  }, [filteredGrades]);

  const chartTimeline = useMemo(() => mergeAcademicTimelines(filteredTimeline, classTimeline), [filteredTimeline, classTimeline]);
  const semesterOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const point of timeline) if (point.monthKey) {
      const [year, monthValue] = point.monthKey.split("-");
      keys.add(`${year}.${Number(monthValue) <= 6 ? "1" : "2"}`);
    }
    for (const grade of grades) if (grade.submittedAt) {
      const date = new Date(grade.submittedAt);
      keys.add(`${date.getFullYear()}.${date.getMonth() + 1 <= 6 ? "1" : "2"}`);
    }
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [timeline, grades]);

  const presenceRate = useMemo(() => {
    if (!attendance.length) return "—";
    // Regra única: atrasado conta presença e justificada neutra sai do
    // denominador; só justificadas neutras = sem percentual.
    const rates = countAttendanceByPolicy(attendance);
    return rates.attendancePercent === null ? "—" : `${Math.round(rates.attendancePercent)}%`;
  }, [attendance]);

  // Alerta de desempenho inteligente com base na tendência
  const performanceAlert = useMemo(() => {
    if (filteredGrades.length < 2) {
      return { type: "info", text: "Continue realizando as atividades e quizzes para gerar análises de tendência acadêmica." };
    }
    const recent = filteredGrades.slice(-2);
    const lastScore = recent[1]?.score ?? 0;
    const prevScore = recent[0]?.score ?? 0;
    if (lastScore > prevScore + 5) {
      return { type: "success", text: `Desempenho em alta! Sua nota mais recente (${lastScore} pts) superou a anterior em ${(lastScore - prevScore).toFixed(0)} pontos.` };
    }
    if (lastScore < prevScore - 5) {
      return { type: "warning", text: `Atenção: leve queda de ${(prevScore - lastScore).toFixed(0)} pontos na última atividade. Recomendamos revisar a trilha adaptativa.` };
    }
    return { type: "stable", text: "Seu ritmo de notas está estável e consistente ao longo do semestre." };
  }, [filteredGrades]);

  // Agrupamento por Disciplina / Curso
  const gradesByCourse = useMemo(() => {
    const map: Record<string, { courseTitle: string; count: number; totalScore: number; grades: GradeRecord[] }> = {};
    filteredGrades.forEach((g) => {
      const title = g.courseTitle || "Geral";
      if (!map[title]) {
        map[title] = { courseTitle: title, count: 0, totalScore: 0, grades: [] };
      }
      map[title].count += 1;
      if (g.score !== null) map[title].totalScore += g.score;
      map[title].grades.push(g);
    });
    return Object.values(map).map((item) => ({
      ...item,
      avg: item.count > 0 ? (item.grades.filter(x => x.score !== null).reduce((acc, x) => acc + (x.score || 0), 0) / (item.grades.filter(x => x.score !== null).length || 1)).toFixed(1) : "—"
    }));
  }, [filteredGrades]);

  const handleExportPDF = async () => {
    if (filteredGrades.length === 0) {
      toast.error("Nenhum registro para exportar no período selecionado.");
      return;
    }
    try {
      const rows = filteredGrades.map((g) => [
        g.courseTitle,
        g.activityTitle,
        g.submittedAt ? new Date(g.submittedAt).toLocaleDateString("pt-BR") : "N/A",
        g.score !== null ? `${g.score} pts` : "Pendente"
      ]);
      const { createTablePdf, downloadPdf } = await import("@/lib/pdf-export");
      const pdfBytes = await createTablePdf(
        `Histórico Acadêmico — Anderson Palafoz (${selectedSemester === "all" ? "Geral" : selectedSemester})`,
        ["Disciplina / Curso", "Atividade", "Data", "Nota"],
        rows
      );
      downloadPdf(pdfBytes, `historico-academico-${selectedSemester}-${Date.now()}.pdf`);
      toast.success("Histórico acadêmico exportado em PDF com sucesso!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao gerar PDF.");
    }
  };



  if (loading) {
    return (
      <div role="status" aria-live="polite" aria-busy="true" className="space-y-8 rounded-lg bg-muted/60 pb-12 font-sans animate-pulse dark:bg-background">
        <p className="sr-only">Carregando seu histórico acadêmico…</p>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-4 w-48 max-w-full bg-muted dark:bg-muted rounded-lg"></div>
            <div className="h-8 w-80 max-w-full bg-muted dark:bg-muted rounded-xl"></div>
            <div className="h-4 w-96 max-w-full bg-muted dark:bg-muted/60 rounded-lg"></div>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-40 bg-muted dark:bg-muted rounded-lg"></div>
            <div className="h-10 w-32 bg-muted dark:bg-muted rounded-lg"></div>
          </div>
        </div>

        <div className="h-16 w-full bg-muted dark:bg-muted rounded-lg"></div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="h-32 bg-white dark:bg-card rounded-lg border border-border dark:border-border p-5 space-y-3">
            <div className="h-4 w-28 bg-muted dark:bg-muted rounded-lg"></div>
            <div className="h-8 w-20 bg-muted dark:bg-muted rounded-lg"></div>
          </div>
          <div className="h-32 bg-white dark:bg-card rounded-lg border border-border dark:border-border p-5 space-y-3">
            <div className="h-4 w-28 bg-muted dark:bg-muted rounded-lg"></div>
            <div className="h-8 w-20 bg-muted dark:bg-muted rounded-lg"></div>
          </div>
          <div className="h-32 bg-white dark:bg-card rounded-lg border border-border dark:border-border p-5 space-y-3">
            <div className="h-4 w-28 bg-muted dark:bg-muted rounded-lg"></div>
            <div className="h-8 w-20 bg-muted dark:bg-muted rounded-lg"></div>
          </div>
        </div>

        <div className="h-64 bg-white dark:bg-card rounded-lg border border-border dark:border-border p-6 space-y-4">
          <div className="h-5 w-48 bg-muted dark:bg-muted rounded-lg"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-24 bg-muted dark:bg-muted/60 rounded-lg"></div>
            <div className="h-24 bg-muted dark:bg-muted/60 rounded-lg"></div>
            <div className="h-24 bg-muted dark:bg-muted/60 rounded-lg"></div>
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-6 space-y-4 bg-white dark:bg-card rounded-lg border border-border dark:border-border shadow-sm">
        <div className="p-4 bg-primary/5 dark:bg-primary/15 text-primary rounded-lg">
          <AlertTriangle size={32} aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-lg font-black text-foreground dark:text-foreground">Não foi possível carregar o histórico acadêmico.</h2>
          <p className="mt-1 text-xs text-muted-foreground max-w-md">{loadError}</p>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="inline-flex min-h-11 items-center bg-[#B5121B] hover:bg-[#8F0E15] text-white font-black text-base px-6 py-3 rounded-lg shadow-md transition"
        >
          Tentar Novamente
        </button>
      </div>
    );
  }

  return (
    <main className="space-y-8 bg-muted/60 pb-12 font-sans text-foreground dark:bg-background dark:text-foreground">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="section-kicker">
            <Cloud size={14} aria-hidden="true" /> Histórico
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Meu histórico</h1>
          <p className="mt-2 max-w-2xl text-xs sm:text-sm leading-6 text-muted-foreground dark:text-muted-foreground">Acompanhe notas e frequência usando somente registros acadêmicos reais da sua conta.</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex max-w-full items-center gap-2 bg-white dark:bg-card border border-border dark:border-border p-2.5 rounded-lg shadow-xs">
            <Filter size={15} className="text-primary shrink-0" />
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              aria-label="Filtrar histórico por semestre"
              className="min-h-11 max-w-full rounded-md bg-transparent text-base font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 dark:text-foreground"
            >
              <option value="all">Todos os semestres registrados</option>
              {semesterOptions.map((semester) => <option key={semester} value={semester}>{semester}</option>)}
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={filteredGrades.length === 0}
            title={filteredGrades.length === 0 ? "Nada para exportar no período selecionado" : undefined}
            className="inline-flex min-h-11 items-center gap-2 bg-[#B5121B] hover:bg-[#8F0E15] text-white font-black text-base px-5 py-3 rounded-lg shadow-md transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={15} /> Exportar PDF
          </button>
        </div>
      </header>

      {/* Resumo calculado a partir dos registros carregados */}
      <div className={`p-4 rounded-lg border flex items-center gap-3.5 shadow-xs ${
        performanceAlert.type === "success" ? "bg-success-50 dark:bg-success-950/40 border-success-200 dark:border-success-900 text-success-900 dark:text-success-200" :
        performanceAlert.type === "warning" ? "bg-warn-50 dark:bg-warn-950/40 border-warn-200 dark:border-warn-900 text-warn-900 dark:text-warn-200" :
        "bg-brand-50 dark:bg-stone-900/40 border-brand-100 dark:border-stone-800 text-stone-800 dark:text-brand-100"
      }`}>
        {performanceAlert.type === "success" ? <CheckCircle2 size={20} className="text-success-600 shrink-0" /> :
         performanceAlert.type === "warning" ? <AlertTriangle size={20} className="text-warn-600 shrink-0" /> :
         <TrendingUp size={20} className="text-brand-600 shrink-0" />}
        <div className="min-w-0 text-xs font-bold break-words">
          <span className="uppercase tracking-wider block text-[10px] opacity-75 mb-0.5">Resumo do desempenho registrado</span>
          {performanceAlert.text}
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Média das Notas</span><Award size={20} className="text-primary" /></div><p className="mt-3 text-3xl font-black text-foreground dark:text-foreground">{gradeAverage}</p><p className="mt-1 text-xs text-muted-foreground">pontuação média no filtro</p></div>
        <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Frequência Geral</span><CalendarCheck size={20} className="text-success-600" /></div><p className="mt-3 text-3xl font-black text-success-700 dark:text-success-400">{presenceRate}</p><p className="mt-1 text-xs text-muted-foreground">presenças registradas</p></div>
        <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Avaliações Filtradas</span><TrendingUp size={20} className="text-brand-600" /></div><p className="mt-3 text-3xl font-black text-foreground dark:text-foreground">{filteredGrades.length}</p><p className="mt-1 text-xs text-muted-foreground">atividades pontuadas</p></div>
      </section>

      {/* Visão Detalhada por Disciplina */}
      <section className="bg-white dark:bg-card border border-border dark:border-border p-6 rounded-lg shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-foreground dark:text-foreground flex items-center gap-2">
            <BookOpen size={18} className="text-primary" /> Desempenho por Disciplina / Curso
          </h2>
          <span className="text-xs font-bold text-muted-foreground">{gradesByCourse.length} {gradesByCourse.length === 1 ? "disciplina ativa" : "disciplinas ativas"}</span>
        </div>

        {gradesByCourse.length === 0 ? <p className="rounded-lg bg-muted/50 px-4 py-6 text-center text-base leading-6 text-muted-foreground dark:bg-muted/20">Nenhuma avaliação registrada no período selecionado. Quando uma nota for lançada, o desempenho por disciplina aparece aqui.</p> : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {gradesByCourse.map((item, idx) => (
            <div key={idx} className="p-4 rounded-lg border border-border dark:border-border bg-muted/60 dark:bg-muted/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span title={item.courseTitle} className="min-w-0 text-xs font-black text-foreground dark:text-foreground break-words">{item.courseTitle}</span>
                <span className="shrink-0 bg-primary text-white font-black text-xs px-2.5 py-0.5 rounded-lg">{item.avg} pts</span>
              </div>
              <p className="text-[11px] text-muted-foreground">{item.count} {item.count === 1 ? "atividade avaliada" : "atividades avaliadas"}</p>
              <div className="w-full bg-muted dark:bg-muted h-1.5 rounded-full overflow-hidden" role="progressbar" aria-label={`Média em ${item.courseTitle}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(Number(item.avg) || 0, 100)} aria-valuetext={`${item.avg} pontos`}>
                <div className="bg-primary h-full" style={{ width: `${Math.min(Number(item.avg) || 0, 100)}%` }} />
              </div>
            </div>
          ))}
        </div>}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-3"><div><h2 className="text-lg font-black text-foreground dark:text-foreground flex items-center gap-2"><Calendar size={18} className="text-primary" /> Evolução Gráfica das Notas</h2><p className="mt-1 text-xs text-muted-foreground">Comparativo temporal entre seu desempenho e a média da turma.</p></div><BarChart3 size={20} className="text-primary" /></div>
          {chartTimeline.length === 0 ? <p className="rounded-lg bg-muted/50 px-4 py-10 text-center text-base leading-6 text-muted-foreground dark:bg-muted/20">Ainda não há notas registradas para montar a evolução. O gráfico aparece depois da primeira avaliação com nota.</p> : <div className="h-72 w-full pt-2 text-foreground">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartTimeline} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.18} />
                <XAxis dataKey="month" stroke="currentColor" tick={{ fill: "currentColor" }} fontSize={16} tickLine={false} interval="preserveStartEnd" />
                <YAxis stroke="currentColor" tick={{ fill: "currentColor" }} fontSize={16} domain={[0, 100]} tickLine={false} width={44} />
                <Tooltip content={<AcademicTooltip metric="grade" />} />
                <Legend wrapperStyle={{ fontSize: "16px", paddingTop: "10px" }} />
                <Line type="monotone" dataKey="averageGrade" name="Sua Média" stroke="#B5121B" strokeWidth={3} dot={{ r: 5, fill: "#B5121B" }} activeDot={{ r: 7 }} />
                <Line type="monotone" dataKey="classAverageGrade" name="Média da Turma" stroke="#5B7BA5" strokeWidth={2} strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>}
        </div>

        <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-black text-foreground dark:text-foreground mb-1">Detalhamento das Avaliações</h2>
          <p className="text-xs text-muted-foreground mb-4">Registro completo de notas do semestre filtrado.</p>
          
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {filteredGrades.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-10">Nenhuma avaliação encontrada para o semestre selecionado.</p>
            ) : (
              filteredGrades.map((g, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-lg border border-border dark:border-border bg-muted/50 dark:bg-muted/40">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-foreground dark:text-foreground break-words">{g.activityTitle}</p>
                    <p className="break-words text-[10px] text-muted-foreground">{g.courseTitle} · {g.submittedAt ? new Date(g.submittedAt).toLocaleDateString("pt-BR") : "Data não informada"}</p>
                  </div>
                  <span className="shrink-0 bg-primary/5 dark:bg-brand-950 text-primary dark:text-brand-300 font-black text-xs px-3 py-1 rounded-full border border-primary/25 dark:border-brand-900/40">
                    {g.score !== null ? `${g.score} pts` : "Pendente"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
