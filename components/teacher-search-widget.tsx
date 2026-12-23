"use client";

import { useState, useMemo } from "react";
import { Search, BookOpen, Users, ArrowRight, X, Filter, Calendar } from "lucide-react";
import Link from "next/link";

interface CourseItem {
  id: number;
  title: string;
  level: string;
  modules?: number | null;
  category?: string | null;
}

interface StudentItem {
  id: number;
  name: string | null;
  email: string | null;
  role: string;
  approvalStatus?: string | null;
  lastSignedIn: string | Date;
  createdAt?: string | Date;
}

const SEARCH_REFERENCE_TIME = Date.now();

interface TeacherSearchWidgetProps {
  courses: CourseItem[];
  students: StudentItem[];
}

export function TeacherSearchWidget({ courses, students }: TeacherSearchWidgetProps) {
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "courses" | "students">("all");
  
  // Advanced filters for students
  const [statusFilter, setStatusFilter] = useState<string>("all"); // all, approved, pending, rejected
  const [dateRangeFilter, setDateRangeFilter] = useState<string>("all"); // all, today, week, month

  const filteredCourses = useMemo(() => {
    if (filterType === "students") return [];
    const q = query.toLowerCase().trim();
    if (!q) return courses.slice(0, 5);
    return courses.filter(
      (c) => c.title.toLowerCase().includes(q) || c.level.toLowerCase().includes(q) || (c.category && c.category.toLowerCase().includes(q))
    );
  }, [courses, query, filterType]);

  const filteredStudents = useMemo(() => {
    if (filterType === "courses") return [];
    const q = query.toLowerCase().trim();
    
    return students.filter((s) => {
      // Text query match
      const matchesQuery = !q || 
        (s.name && s.name.toLowerCase().includes(q)) || 
        (s.email && s.email.toLowerCase().includes(q));

      if (!matchesQuery) return false;

      // Status match
      if (statusFilter !== "all" && s.approvalStatus !== statusFilter) {
        return false;
      }

      // Date range match (based on lastSignedIn or createdAt)
      if (dateRangeFilter !== "all") {
        const dateValue = s.lastSignedIn || s.createdAt;
        if (!dateValue) return false;
        const studentDate = new Date(dateValue).getTime();
        const diffDays = (SEARCH_REFERENCE_TIME - studentDate) / (1000 * 60 * 60 * 24);

        if (dateRangeFilter === "today" && diffDays > 1) return false;
        if (dateRangeFilter === "week" && diffDays > 7) return false;
        if (dateRangeFilter === "month" && diffDays > 30) return false;
      }

      return true;
    });
  }, [students, query, filterType, statusFilter, dateRangeFilter]);

  const clearFilters = () => {
    setQuery("");
    setFilterType("all");
    setStatusFilter("all");
    setDateRangeFilter("all");
  };

  const hasActiveFilters = query || filterType !== "all" || statusFilter !== "all" || dateRangeFilter !== "all";

  return (
    <div className="surface-card p-6 sm:p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Search className="text-primary" size={20} /> Motor de Busca & Filtros Avançados
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Filtre cursos e alunos por termo, status de aprovação e período de atividade em tempo real.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterType("all")}
            aria-pressed={filterType === "all"} className={`inline-flex min-h-11 items-center px-3 py-1.5 rounded-full text-base font-bold transition ${filterType === "all" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            Todos
          </button>
          <button
            onClick={() => setFilterType("courses")}
            aria-pressed={filterType === "courses"} className={`inline-flex min-h-11 items-center px-3 py-1.5 rounded-full text-base font-bold transition ${filterType === "courses" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            Cursos
          </button>
          <button
            onClick={() => setFilterType("students")}
            aria-pressed={filterType === "students"} className={`inline-flex min-h-11 items-center px-3 py-1.5 rounded-full text-base font-bold transition ${filterType === "students" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            Alunos
          </button>
        </div>
      </div>

      {/* Barra de Pesquisa Principal */}
      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-muted-foreground">
          <Search size={18} />
        </span>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Busque por título do curso, nível (ex: B1), nome ou email do aluno..." aria-label="Buscar cursos e alunos"
          className="w-full rounded-2xl border border-border bg-background pl-11 pr-10 py-3.5 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center pr-2 text-muted-foreground hover:text-foreground"
            title="Limpar busca" aria-label="Limpar busca"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Filtros Avançados (Status e Data) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-muted/50 border border-border/60">
        <div>
          <label htmlFor="teacher-search-status" className="text-base font-bold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1">
            <Filter size={13} aria-hidden="true" /> Status do Aluno
          </label>
          <select
            id="teacher-search-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-base font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Todos os Status</option>
            <option value="approved">Aprovados</option>
            <option value="pending">Pendentes</option>
            <option value="rejected">Rejeitados</option>
          </select>
        </div>

        <div>
          <label htmlFor="teacher-search-period" className="text-base font-bold uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1">
            <Calendar size={13} aria-hidden="true" /> Período de Atividade
          </label>
          <select
            id="teacher-search-period"
            value={dateRangeFilter}
            onChange={(e) => setDateRangeFilter(e.target.value)}
            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-base font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Qualquer Data</option>
            <option value="today">Últimas 24 horas</option>
            <option value="week">Últimos 7 dias</option>
            <option value="month">Últimos 30 dias</option>
          </select>
        </div>

        <div className="flex items-end">
          {hasActiveFilters ? (
            <button
              onClick={clearFilters}
              className="min-h-11 w-full py-2 px-4 rounded-lg border border-primary/25 bg-primary/5 text-primary hover:bg-primary/10 dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-300 text-xs font-bold transition flex items-center justify-center gap-1.5"
            >
              <X size={14} /> Limpar Filtros
            </button>
          ) : (
            <div className="w-full py-2 px-4 text-center text-xs text-muted-foreground font-medium">
              Nenhum filtro ativo
            </div>
          )}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">{filteredCourses.length} curso(s) e {filteredStudents.length} aluno(s) encontrados</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Cursos Encontrados */}
        {filterType !== "students" && (
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <BookOpen size={14} className="text-primary" /> Cursos Correspondentes ({filteredCourses.length})
            </h3>
            {filteredCourses.length === 0 ? (
              <p className="text-xs text-muted-foreground p-4 bg-muted/30 rounded-xl border border-border/50">Nenhum curso encontrado.</p>
            ) : (
              <div className="space-y-2">
                {filteredCourses.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl border border-border/70 bg-muted/40 flex items-center justify-between gap-3 hover:border-primary/25 transition">
                    <div className="min-w-0"><h4 className="break-words text-base font-black text-foreground">{c.title}</h4>
                      <p className="break-words text-base text-muted-foreground mt-0.5">Nível {c.level} {c.category ? `• ${c.category}` : ""}</p>
                    </div>
                    <Link
                      href={`/cursos/${c.id}`}
                      className="inline-flex min-h-11 shrink-0 items-center px-3 py-1.5 rounded-full bg-primary/10 text-primary hover:bg-primary hover:text-white transition text-base font-bold gap-1"
                    >
                      Ver <ArrowRight size={14} />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Alunos Encontrados */}
        {filterType !== "courses" && (
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Users size={14} className="text-primary" /> Alunos Correspondentes ({filteredStudents.length})
            </h3>
            {filteredStudents.length === 0 ? (
              <p className="text-xs text-muted-foreground p-4 bg-muted/30 rounded-xl border border-border/50">Nenhum aluno encontrado para os filtros selecionados.</p>
            ) : (
              <div className="space-y-2">
                {filteredStudents.map((s) => (
                  <div key={s.id} className="p-3.5 rounded-xl border border-border/70 bg-muted/40 flex items-center justify-between gap-3 hover:border-primary/25 transition">
                    <div className="min-w-0"><h4 className="break-words text-base font-black text-foreground">{s.name || "Aluno sem nome"}</h4>
                      <p className="break-all text-base text-muted-foreground mt-0.5">{s.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="break-words text-base font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary dark:text-brand-300">
                        {{ approved: "Aprovado", pending: "Pendente", rejected: "Rejeitado", student: "Aluno", professor: "Professor", admin: "Admin", super_admin: "Superadmin" }[s.approvalStatus || s.role] || s.approvalStatus || s.role}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
