"use client";

import { SUPER_ADMIN_EMAIL, isTeacherOrAdminRole } from "@/lib/role-capabilities";

import { useState, useEffect, useMemo, useTransition } from "react";
import { Search, BookOpen, Users, GraduationCap, ArrowRight, X, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

interface CourseItem {
  id: number;
  title: string;
  level: string;
  modules?: number | null;
  category?: string | null;
}

interface UserItem {
  id: number;
  name: string | null;
  email: string | null;
  role: string;
  approvalStatus?: string | null;
  lastSignedIn: string | Date;
}

const ITEMS_PER_PAGE = 5;

export function AdminSearchWidget() {
  const [query, setQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<"all" | "teachers" | "students" | "courses">("all");
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [usersList, setUsersList] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Pagination states per section
  const [teacherPage, setTeacherPage] = useState(1);
  const [studentPage, setStudentPage] = useState(1);
  const [coursePage, setCoursePage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
    const fetchData = async () => {
      try {
        const params = new URLSearchParams({ page: "1" });
        if (query.trim()) params.set("q", query.trim());
        const res = await fetch(`/api/admin/search?${params.toString()}`, { cache: "no-store" });
        if (!res.ok) { setLoadError(true); return; }
        const data = await res.json();
        setLoadError(false);
        setCourses(data.courses || []);
        setUsersList(data.users || []);
      } catch (err) {
        setLoadError(true);
        console.error("Error fetching admin search data:", err);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const teachers = useMemo(() => {
    return usersList.filter((u) => isTeacherOrAdminRole(u.role) || u.email === SUPER_ADMIN_EMAIL);
  }, [usersList]);

  const students = useMemo(() => {
    return usersList.filter((u) => u.role === "user" || u.role === "student");
  }, [usersList]);

  const filteredTeachers = useMemo(() => {
    if (filterCategory === "students" || filterCategory === "courses") return [];
    const q = query.toLowerCase().trim();
    if (!q) return teachers;
    return teachers.filter(
      (t) => (t.name && t.name.toLowerCase().includes(q)) || (t.email && t.email.toLowerCase().includes(q))
    );
  }, [teachers, query, filterCategory]);

  const filteredStudents = useMemo(() => {
    if (filterCategory === "teachers" || filterCategory === "courses") return [];
    const q = query.toLowerCase().trim();
    if (!q) return students;
    return students.filter(
      (s) => (s.name && s.name.toLowerCase().includes(q)) || (s.email && s.email.toLowerCase().includes(q))
    );
  }, [students, query, filterCategory]);

  const filteredCourses = useMemo(() => {
    if (filterCategory === "teachers" || filterCategory === "students") return [];
    const q = query.toLowerCase().trim();
    if (!q) return courses;
    return courses.filter(
      (c) => c.title.toLowerCase().includes(q) || c.level.toLowerCase().includes(q) || (c.category && c.category.toLowerCase().includes(q))
    );
  }, [courses, query, filterCategory]);

  // Paginated slices
  const paginatedTeachers = useMemo(() => {
    const start = (teacherPage - 1) * ITEMS_PER_PAGE;
    return filteredTeachers.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredTeachers, teacherPage]);

  const paginatedStudents = useMemo(() => {
    const start = (studentPage - 1) * ITEMS_PER_PAGE;
    return filteredStudents.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredStudents, studentPage]);

  const paginatedCourses = useMemo(() => {
    const start = (coursePage - 1) * ITEMS_PER_PAGE;
    return filteredCourses.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredCourses, coursePage]);

  const handleCategoryChange = (cat: "all" | "teachers" | "students" | "courses") => {
    startTransition(() => {
      setFilterCategory(cat);
      setTeacherPage(1);
      setStudentPage(1);
      setCoursePage(1);
    });
  };

  const handleQueryChange = (val: string) => {
    startTransition(() => {
      setQuery(val);
      setTeacherPage(1);
      setStudentPage(1);
      setCoursePage(1);
    });
  };

  const clearSearch = () => {
    startTransition(() => {
      setQuery("");
      setFilterCategory("all");
      setTeacherPage(1);
      setStudentPage(1);
      setCoursePage(1);
    });
  };

  const hasActiveFilters = query || filterCategory !== "all";

  if (loading) {
    return (
      <div className="surface-card p-6 sm:p-8 flex items-center justify-center gap-3">
        <Loader2 className="animate-spin text-primary" size={24} />
        <span className="text-xs sm:text-sm font-semibold text-muted-foreground">Carregando motor de busca administrativa...</span>
      </div>
    );
  }

  return (
    <div className="surface-card p-4 sm:p-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2">
            <Search className="text-primary shrink-0" size={20} /> Motor de Busca Ampliado & Mobile
          </h2>
          <p className="text-xs text-muted-foreground mt-1">
            Pesquise por professores, alunos e cursos com transições fluidas e otimização para celular.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <button
            aria-pressed={filterCategory === "all"} onClick={() => handleCategoryChange("all")}
            className={`min-h-11 rounded-full px-3 py-2 text-center text-xs font-bold transition ${filterCategory === "all" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            Todos
          </button>
          <button
            aria-pressed={filterCategory === "teachers"} onClick={() => handleCategoryChange("teachers")}
            className={`min-h-11 rounded-full px-3 py-2 text-center text-xs font-bold transition ${filterCategory === "teachers" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            Professores ({teachers.length})
          </button>
          <button
            aria-pressed={filterCategory === "students"} onClick={() => handleCategoryChange("students")}
            className={`min-h-11 rounded-full px-3 py-2 text-center text-xs font-bold transition ${filterCategory === "students" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            Alunos ({students.length})
          </button>
          <button
            aria-pressed={filterCategory === "courses"} onClick={() => handleCategoryChange("courses")}
            className={`min-h-11 rounded-full px-3 py-2 text-center text-xs font-bold transition ${filterCategory === "courses" ? "bg-primary text-white shadow-md" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            Cursos ({courses.length})
          </button>
        </div>
      </div>

      <div className="relative">
        <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-muted-foreground">
          <Search size={18} />
        </span>
        <input
          type="search"
          aria-label="Buscar professores, alunos e cursos"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="Busque por nome, email ou título do curso..."
          className="w-full rounded-2xl border border-border bg-background pl-11 pr-10 py-3.5 text-xs sm:text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-primary shadow-sm"
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            aria-label="Limpar busca" className="absolute inset-y-0 right-0 flex min-w-11 items-center justify-center pr-2 text-muted-foreground hover:text-foreground"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {hasActiveFilters && (
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <span>Filtro ativo: <strong className="text-foreground">{{ all: "Todos", teachers: "Professores", students: "Alunos", courses: "Cursos" }[filterCategory]}</strong></span>
          <button type="button" onClick={clearSearch} className="inline-flex min-h-11 items-center font-bold text-primary hover:underline">Limpar filtros</button>
        </div>
      )}

      {loadError && <p role="alert" className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 font-semibold text-brand-800 dark:bg-primary/15 dark:text-brand-300">A busca não pôde ser consultada agora; os resultados abaixo podem estar incompletos.</p>}
      {/* Grid de Seções com Skeleton Loader */}
      <div className="grid grid-cols-1 gap-4 relative">
        {isPending && (
          <div className="absolute inset-0 bg-background/60 backdrop-blur-xs z-10 flex items-center justify-center rounded-2xl">
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-card border border-border shadow-lg">
              <Loader2 className="animate-spin text-primary" size={16} />
              <span className="text-xs font-bold text-foreground">Atualizando resultados...</span>
            </div>
          </div>
        )}

        {/* Professores */}
        {filterCategory !== "students" && filterCategory !== "courses" && (
          <div className="space-y-3 flex flex-col justify-between p-4 rounded-2xl border border-border/60 bg-muted/20">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mb-3">
                <GraduationCap size={14} className="text-primary" /> Professores ({filteredTeachers.length})
              </h3>
              {isPending ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="p-3 rounded-xl border border-border/70 bg-muted/20 animate-pulse flex items-center justify-between">
                      <div className="space-y-1.5 w-3/4">
                        <div className="h-3.5 bg-muted rounded w-1/2" />
                        <div className="h-2.5 bg-muted rounded w-3/4" />
                      </div>
                      <div className="h-6 w-16 bg-muted rounded-lg" />
                    </div>
                  ))}
                </div>
              ) : filteredTeachers.length === 0 ? (
                <p className="text-xs text-muted-foreground p-4 bg-muted/30 rounded-xl border border-border/50 text-center">Nenhum professor encontrado.</p>
              ) : (
                <div className="space-y-2">
                  {paginatedTeachers.map((t) => (
                    <div key={t.id} className="p-3.5 rounded-xl border border-border/70 bg-background flex items-center justify-between hover:border-primary/25 transition shadow-xs">
                      <div className="min-w-0 pr-2">
                        <h4 className="text-xs font-black text-foreground truncate">{t.name || "Professor"}</h4>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{t.email}</p>
                      </div>
                      <Link
                        href="/admin/usuarios"
                        className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-warn-500/10 px-3 py-2 text-[11px] font-bold text-warn-700 transition hover:bg-warn-500 hover:text-white dark:text-warn-300"
                      >
                        Gerenciar
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {filteredTeachers.length > ITEMS_PER_PAGE && (
              <div className="flex items-center justify-between pt-3 mt-3 border-t border-border/50 text-xs">
                <span className="text-muted-foreground">Pág. {teacherPage} de {Math.ceil(filteredTeachers.length / ITEMS_PER_PAGE)}</span>
                <div className="flex items-center gap-1">
                  <button
                    aria-label="Página anterior de professores" onClick={() => startTransition(() => setTeacherPage((p) => Math.max(1, p - 1)))}
                    disabled={teacherPage === 1}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background p-2 disabled:opacity-40"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    aria-label="Próxima página de professores" onClick={() => startTransition(() => setTeacherPage((p) => (p * ITEMS_PER_PAGE < filteredTeachers.length ? p + 1 : p)))}
                    disabled={teacherPage * ITEMS_PER_PAGE >= filteredTeachers.length}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background p-2 disabled:opacity-40"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Alunos */}
        {filterCategory !== "teachers" && filterCategory !== "courses" && (
          <div className="space-y-3 flex flex-col justify-between p-4 rounded-2xl border border-border/60 bg-muted/20">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mb-3">
                <Users size={14} className="text-primary" /> Alunos ({filteredStudents.length})
              </h3>
              {isPending ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="p-3 rounded-xl border border-border/70 bg-muted/20 animate-pulse flex items-center justify-between">
                      <div className="space-y-1.5 w-3/4">
                        <div className="h-3.5 bg-muted rounded w-1/2" />
                        <div className="h-2.5 bg-muted rounded w-3/4" />
                      </div>
                      <div className="h-6 w-16 bg-muted rounded-lg" />
                    </div>
                  ))}
                </div>
              ) : filteredStudents.length === 0 ? (
                <p className="text-xs text-muted-foreground p-4 bg-muted/30 rounded-xl border border-border/50 text-center">Nenhum aluno encontrado.</p>
              ) : (
                <div className="space-y-2">
                  {paginatedStudents.map((s) => (
                    <div key={s.id} className="p-3.5 rounded-xl border border-border/70 bg-background flex items-center justify-between hover:border-primary/25 transition shadow-xs">
                      <div className="min-w-0 pr-2">
                        <h4 className="text-xs font-black text-foreground truncate">{s.name || "Aluno"}</h4>
                        <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{s.email}</p>
                      </div>
                      <Link
                        href="/admin/usuarios"
                        className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-primary/10 px-3 py-2 text-[11px] font-bold text-primary transition hover:bg-primary hover:text-white"
                      >
                        Gerenciar
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {filteredStudents.length > ITEMS_PER_PAGE && (
              <div className="flex items-center justify-between pt-3 mt-3 border-t border-border/50 text-xs">
                <span className="text-muted-foreground">Pág. {studentPage} de {Math.ceil(filteredStudents.length / ITEMS_PER_PAGE)}</span>
                <div className="flex items-center gap-1">
                  <button
                    aria-label="Página anterior de alunos" onClick={() => startTransition(() => setStudentPage((p) => Math.max(1, p - 1)))}
                    disabled={studentPage === 1}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background p-2 disabled:opacity-40"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    aria-label="Próxima página de alunos" onClick={() => startTransition(() => setStudentPage((p) => (p * ITEMS_PER_PAGE < filteredStudents.length ? p + 1 : p)))}
                    disabled={studentPage * ITEMS_PER_PAGE >= filteredStudents.length}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background p-2 disabled:opacity-40"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Cursos */}
        {filterCategory !== "teachers" && filterCategory !== "students" && (
          <div className="space-y-3 flex flex-col justify-between p-4 rounded-2xl border border-border/60 bg-muted/20">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mb-3">
                <BookOpen size={14} className="text-primary" /> Cursos ({filteredCourses.length})
              </h3>
              {isPending ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="p-3 rounded-xl border border-border/70 bg-muted/20 animate-pulse flex items-center justify-between">
                      <div className="space-y-1.5 w-3/4">
                        <div className="h-3.5 bg-muted rounded w-1/2" />
                        <div className="h-2.5 bg-muted rounded w-3/4" />
                      </div>
                      <div className="h-6 w-16 bg-muted rounded-lg" />
                    </div>
                  ))}
                </div>
              ) : filteredCourses.length === 0 ? (
                <p className="text-xs text-muted-foreground p-4 bg-muted/30 rounded-xl border border-border/50 text-center">Nenhum curso encontrado.</p>
              ) : (
                <div className="space-y-2">
                  {paginatedCourses.map((c) => (
                    <div key={c.id} className="p-3.5 rounded-xl border border-border/70 bg-background flex items-center justify-between hover:border-primary/25 transition shadow-xs">
                      <div className="min-w-0 pr-2">
                        <h4 className="text-xs font-black text-foreground truncate">{c.title}</h4>
                        <p className="text-[11px] text-muted-foreground mt-0.5">Nível {c.level}</p>
                      </div>
                      <Link
                        href={`/cursos/${c.id}`}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-primary/10 px-3 py-2 text-[11px] font-bold text-primary transition hover:bg-primary hover:text-white"
                      >
                        Ver <ArrowRight size={12} />
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {filteredCourses.length > ITEMS_PER_PAGE && (
              <div className="flex items-center justify-between pt-3 mt-3 border-t border-border/50 text-xs">
                <span className="text-muted-foreground">Pág. {coursePage} de {Math.ceil(filteredCourses.length / ITEMS_PER_PAGE)}</span>
                <div className="flex items-center gap-1">
                  <button
                    aria-label="Página anterior de cursos" onClick={() => startTransition(() => setCoursePage((p) => Math.max(1, p - 1)))}
                    disabled={coursePage === 1}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background p-2 disabled:opacity-40"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    aria-label="Próxima página de cursos" onClick={() => startTransition(() => setCoursePage((p) => (p * ITEMS_PER_PAGE < filteredCourses.length ? p + 1 : p)))}
                    disabled={coursePage * ITEMS_PER_PAGE >= filteredCourses.length}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-background p-2 disabled:opacity-40"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
