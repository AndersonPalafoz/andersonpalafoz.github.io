"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { BookOpen, Plus, Video, Clock, Loader2, Upload, FileText, Headphones, ChevronUp, ChevronDown, Target, ClipboardCheck, Pencil, X, Trash2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { ListPagination, useListPagination } from "@/components/list-pagination";
import { useModalA11y } from "@/components/use-modal-a11y";

interface Course {
  id: number;
  title: string;
  level: string;
}

interface Lesson {
  id: number;
  moduleId: number;
  title: string;
  description: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  duration: number | null;
  order: number;
  content: string | null;
  pedagogy?: {
    learningObjectives: string[];
    evidenceOfLearning: string[];
  };
  moduleTitle?: string;
  materialUrl?: string;
  activityCount?: number;
  completeness?: { isEmpty: boolean; missing: string[] };
}

function AdminAulasContent() {
  const searchParams = useSearchParams();
  const requestedCourseId = Number(searchParams.get("courseId"));
  const requestedCourseIdValid = Number.isInteger(requestedCourseId) && requestedCourseId > 0 ? requestedCourseId : null;
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [lessonsError, setLessonsError] = useState<string | null>(null);
  const [coursesReload, setCoursesReload] = useState(0);
  const [lessonsReload, setLessonsReload] = useState(0);
  const lessonsRequestRef = useRef(0);
  const [saving, setSaving] = useState(false);
  const [uploadingMaterial, setUploadingMaterial] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [formData, setFormData] = useState({
    moduleTitle: "Módulo 1: Fundamentos da Aula",
    title: "",
    description: "",
    videoUrl: "",
    audioUrl: "",
    duration: 15,
    order: 1,
    content: "",
    materialUrl: "",
    learningObjectives: "",
    evidenceOfLearning: "",
  });
  const [editingPedagogy, setEditingPedagogy] = useState<Lesson | null>(null);
  const [pedagogyDraft, setPedagogyDraft] = useState({ learningObjectives: "", evidenceOfLearning: "" });
  const [savingPedagogy, setSavingPedagogy] = useState(false);
  const [trashLessons, setTrashLessons] = useState<Lesson[]>([]);
  const [pendingLessonAction, setPendingLessonAction] = useState<{ lesson: Lesson; action: "trash" | "restore" | "permanent"; impactMessage?: string } | null>(null);
  const [deletingLesson, setDeletingLesson] = useState(false);
  const lessonActionRef = useModalA11y(Boolean(pendingLessonAction), () => { if (!deletingLesson) setPendingLessonAction(null); });
  const pedagogyRef = useModalA11y<HTMLFormElement>(Boolean(editingPedagogy), () => { if (!savingPedagogy) setEditingPedagogy(null); });
  const lessonsPagination = useListPagination(lessons.map((lesson, index) => ({ lesson, index })), 20, [selectedCourseId]);

  useEffect(() => {
    let cancelled = false;
    async function loadCourses() {
      try {
        setLoadingCourses(true);
        setCoursesError(null);
        const res = await fetch("/api/admin/courses");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Falha ao carregar cursos.");
        if (cancelled) return;
        const list: Course[] = Array.isArray(data) ? data : [];
        setCourses(list);
        // "Gerenciar Aulas" chega com ?courseId=: pré-seleciona esse curso,
        // não o primeiro da lista. ID ausente/inválido/fora da lista cai
        // para o primeiro curso visível.
        setSelectedCourseId((current) => {
          if (requestedCourseIdValid && list.some((course) => course.id === requestedCourseIdValid)) return requestedCourseIdValid;
          if (current && list.some((course) => course.id === current)) return current;
          return list[0]?.id ?? null;
        });
      } catch (err) {
        if (cancelled) return;
        // Erro HTTP não é "nenhum curso": mostra o erro com retry.
        setCoursesError(err instanceof Error ? err.message : "Falha ao carregar cursos.");
        toast.error("Falha ao carregar cursos.");
      } finally {
        if (!cancelled) setLoadingCourses(false);
      }
    }
    void loadCourses();
    return () => { cancelled = true; };
  }, [requestedCourseIdValid, coursesReload]);

  useEffect(() => {
    if (!selectedCourseId) return;
    // Anti-corrida: só a resposta do pedido mais recente entra na tela;
    // trocar de curso limpa as aulas anteriores na hora (nunca exibe aula
    // de outro curso sob o nome do curso novo).
    const requestId = ++lessonsRequestRef.current;
    async function loadLessons() {
      try {
        setLoadingLessons(true);
        setLessonsError(null);
        setLessons([]);
        const res = await fetch(`/api/admin/lessons?courseId=${selectedCourseId}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Falha ao carregar aulas.");
        if (lessonsRequestRef.current !== requestId) return;
        setLessons(Array.isArray(data.lessons) ? data.lessons : []);
        const trashRes = await fetch(`/api/admin/lessons?courseId=${selectedCourseId}&mode=trash`);
        const trashData = await trashRes.json().catch(() => ({}));
        if (lessonsRequestRef.current === requestId && trashRes.ok) setTrashLessons(Array.isArray(trashData.lessons) ? trashData.lessons : []);
      } catch (err) {
        if (lessonsRequestRef.current !== requestId) return;
        // Erro ≠ curso sem aulas: lista fica vazia, mas o erro aparece
        // com "Tentar novamente" em vez do estado vazio silencioso.
        setLessons([]);
        setLessonsError(err instanceof Error ? err.message : "Falha ao carregar aulas.");
        toast.error("Falha ao carregar aulas.");
      } finally {
        if (lessonsRequestRef.current === requestId) setLoadingLessons(false);
      }
    }
    void loadLessons();
  }, [selectedCourseId, lessonsReload]);

  const retryLessons = useCallback(() => setLessonsReload((value) => value + 1), []);

  // Reconcilia com o servidor sem limpar a tela nem mostrar carregando:
  // a lista e a lixeira já foram atualizadas na hora pela ação.
  const refreshLessonsSilently = useCallback(async (courseId: number) => {
    const requestId = ++lessonsRequestRef.current;
    try {
      const [res, trashRes] = await Promise.all([
        fetch(`/api/admin/lessons?courseId=${courseId}`),
        fetch(`/api/admin/lessons?courseId=${courseId}&mode=trash`),
      ]);
      if (lessonsRequestRef.current !== requestId) return;
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (lessonsRequestRef.current === requestId && Array.isArray(data.lessons)) setLessons(data.lessons);
      }
      if (trashRes.ok) {
        const trashData = await trashRes.json().catch(() => ({}));
        if (lessonsRequestRef.current === requestId && Array.isArray(trashData.lessons)) setTrashLessons(trashData.lessons);
      }
    } catch {
      // Mantém o estado local já atualizado; a próxima carga reconcilia.
    }
  }, []);

  const runLessonAction = async (confirmImpact = false) => {
    if (!selectedCourseId || !pendingLessonAction) return;
    const { lesson, action } = pendingLessonAction;
    setDeletingLesson(true);
    try {
      const params = new URLSearchParams({ courseId: String(selectedCourseId), lessonId: String(lesson.id) });
      if (action === "permanent") params.set("permanent", "true");
      if (action === "restore") params.set("restore", "true");
      if (confirmImpact) params.set("confirmImpact", "true");
      const response = await fetch(`/api/admin/lessons?${params}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (String(data.code || "").includes("CONFIRM_IMPACT")) {
          setPendingLessonAction({ lesson, action, impactMessage: data.error });
          return;
        }
        throw new Error(data.error || "Não foi possível concluir a ação.");
      }
      toast.success(data.message || "Ação concluída.");
      setPendingLessonAction(null);
      // Atualiza lista e lixeira na hora, sem recarregar a página nem
      // limpar as aulas da tela; a reconciliação silenciosa vem depois.
      if (action === "trash") {
        setLessons((current) => current.filter((item) => item.id !== lesson.id));
        setTrashLessons((current) => current.some((item) => item.id === lesson.id) ? current : [...current, lesson]);
      } else if (action === "restore") {
        setTrashLessons((current) => current.filter((item) => item.id !== lesson.id));
        setLessons((current) => current.some((item) => item.id === lesson.id)
          ? current
          : [...current, lesson].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id - b.id));
      } else {
        setTrashLessons((current) => current.filter((item) => item.id !== lesson.id));
      }
      window.dispatchEvent(new Event("trash-updated"));
      void refreshLessonsSilently(selectedCourseId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível concluir a ação.");
    } finally {
      setDeletingLesson(false);
    }
  };

  const handleCreateLesson = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !formData.title) {
      toast.error("Selecione um curso e preencha o título da aula.");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch("/api/admin/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedCourseId,
          ...formData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Falha ao criar aula");

      toast.success("Aula criada com sucesso com material de apoio!");
      setLessons([...lessons, data.lesson]);
      setFormData({
        moduleTitle: "Módulo 1: Fundamentos da Aula",
        title: "",
        description: "",
        videoUrl: "",
        audioUrl: "",
        duration: 15,
        order: lessons.length + 1,
        content: "",
        materialUrl: "",
        learningObjectives: "",
        evidenceOfLearning: "",
      });
      setShowForm(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar aula");
    } finally {
      setSaving(false);
    }
  };

  const moveLesson = async (index: number, direction: "up" | "down") => {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (!selectedCourseId || newIndex < 0 || newIndex >= lessons.length) return;
    const previous = lessons;
    const updated = [...lessons];
    const temp = updated[index];
    updated[index] = updated[newIndex];
    updated[newIndex] = temp;
    const reindexed = updated.map((lesson, orderIndex) => ({ ...lesson, order: orderIndex + 1 }));
    setLessons(reindexed);

    try {
      toast.loading("Salvando nova ordem das aulas...", { id: "reorder-lesson" });
      const response = await fetch("/api/admin/lessons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId: selectedCourseId, lessonIds: reindexed.map((lesson) => lesson.id) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Erro ao salvar ordem das aulas.");
      toast.success("Ordem das aulas alterada e salva com sucesso!", { id: "reorder-lesson" });
    } catch (error) {
      setLessons(previous);
      toast.error(error instanceof Error ? error.message : "Erro ao salvar ordem das aulas.", { id: "reorder-lesson" });
    }
  };

  // Modal da proposta pedagógica: antes o editor abria no fim da página,
  // fora da tela, e o clique parecia não fazer nada. Agora abre como
  // modal sobre a lista, com Esc para fechar e rolagem da página travada.
  useEffect(() => {
    if (!editingPedagogy) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !savingPedagogy) setEditingPedagogy(null);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [editingPedagogy, savingPedagogy]);

  const openPedagogyEditor = (lesson: Lesson) => {
    setEditingPedagogy(lesson);
    setPedagogyDraft({
      learningObjectives: lesson.pedagogy?.learningObjectives.join("\n") || "",
      evidenceOfLearning: lesson.pedagogy?.evidenceOfLearning.join("\n") || "",
    });
  };

  const savePedagogy = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedCourseId || !editingPedagogy) return;
    setSavingPedagogy(true);
    try {
      const response = await fetch("/api/admin/lessons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: selectedCourseId,
          lessonId: editingPedagogy.id,
          learningObjectives: pedagogyDraft.learningObjectives,
          evidenceOfLearning: pedagogyDraft.evidenceOfLearning,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar a proposta pedagógica.");
      setLessons((current) => current.map((lesson) => lesson.id === editingPedagogy.id ? data.lesson : lesson));
      setEditingPedagogy(null);
      toast.success("Objetivos e evidências atualizados para esta aula.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar a proposta pedagógica.");
    } finally {
      setSavingPedagogy(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/60 dark:bg-card/60 py-12 px-4 md:px-8 lg:px-12">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Breadcrumbs Hierárquicos */}
        <nav aria-label="Trilha de navegação" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground dark:text-muted-foreground bg-white dark:bg-card px-6 py-3 rounded-lg border border-border dark:border-border shadow-sm">
          <Link href="/admin" className="inline-flex min-h-11 items-center hover:text-primary font-medium">Painel Admin</Link>
          <span>/</span>
          <Link href="/admin/cursos" className="inline-flex min-h-11 items-center hover:text-primary font-medium">Cursos</Link>
          <span>/</span>
          <span className="text-foreground dark:text-foreground font-bold">Gerenciamento de Aulas & Materiais</span>
        </nav>

        {/* Header */}
        <div className="dashboard-hero flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-lg p-5 sm:p-8">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold text-foreground dark:text-foreground flex items-center gap-3">
              <BookOpen className="text-primary" size={32} />
              Aulas e materiais de apoio
            </h1>
            <p className="text-muted-foreground dark:text-muted-foreground mt-1">
              Eu organizo as aulas por módulos, com vídeos, texto explicativo e materiais complementares.
            </p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex min-h-11 shrink-0 items-center justify-center gap-2 bg-[#B5121B] hover:bg-[#8F0E15] text-white px-6 py-3 rounded-lg font-bold transition shadow-md shadow-primary/20"
          >
            <Plus size={20} />
            {showForm ? "Fechar Formulário" : "Nova Aula + Material"}
          </button>
        </div>

        {/* Seletor de Curso */}
        <div className="bg-white dark:bg-card p-6 rounded-lg border border-border dark:border-border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <label htmlFor="aulas-curso-ativo" className="block text-xs font-bold uppercase text-muted-foreground dark:text-muted-foreground mb-1">Selecionar Curso Ativo</label>
            {loadingCourses ? (
              <p className="text-sm text-muted-foreground dark:text-muted-foreground">Carregando cursos...</p>
            ) : coursesError ? (
              <p role="alert" className="text-sm font-semibold text-primary">
                Não foi possível carregar os cursos: {coursesError}{" "}
                <button type="button" onClick={() => setCoursesReload((value) => value + 1)} className="inline-flex min-h-11 items-center rounded-lg border border-primary/40 px-3 py-1 font-bold hover:bg-primary/5">Tentar novamente</button>
              </p>
            ) : (
              <select
                id="aulas-curso-ativo"
                value={selectedCourseId || ""}
                onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                className="w-full md:w-80 h-11 px-4 rounded-xl border border-border dark:border-border bg-white dark:bg-card font-medium text-foreground dark:text-foreground outline-none focus:border-primary transition"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} (Nível {c.level})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Formulário de Criação de Aula com Upload de Material */}
        {showForm && (
          <div className="bg-white dark:bg-card rounded-lg border border-border dark:border-border shadow-lg p-5 sm:p-8 space-y-6 animate-fadeIn">
            <h2 className="text-xl font-bold text-foreground dark:text-foreground flex items-center gap-2">
              <BookOpen size={20} className="text-primary" />
              Cadastrar Nova Aula & Material de Apoio
            </h2>

            <form onSubmit={handleCreateLesson} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="aula-modulo-titulo" className="block text-sm font-semibold text-foreground dark:text-muted-foreground mb-2">Título do Módulo *</label>
                  <input
                    id="aula-modulo-titulo"
                    type="text"
                    required
                    value={formData.moduleTitle}
                    onChange={(e) => setFormData({ ...formData, moduleTitle: e.target.value })}
                    placeholder="Ex: Módulo 1: Introdução ao Simple Present"
                    className="w-full px-4 py-3 rounded-xl border border-border dark:border-border outline-none focus:border-primary transition"
                  />
                </div>

                <div>
                  <label htmlFor="aula-titulo" className="block text-sm font-semibold text-foreground dark:text-muted-foreground mb-2">Título da Aula *</label>
                  <input
                    id="aula-titulo"
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Ex: Aula 1: Rotinas Diárias e Afirmativas"
                    className="w-full px-4 py-3 rounded-xl border border-border dark:border-border outline-none focus:border-primary transition"
                  />
                </div>

                <div>
                  <label htmlFor="aula-video-url" className="block text-sm font-semibold text-foreground dark:text-muted-foreground mb-2">URL do Vídeo (YouTube / Vídeo Aula)</label>
                  <div className="relative">
                    <Video className="absolute left-3 top-3.5 text-muted-foreground dark:text-muted-foreground" size={18} />
                    <input
                      id="aula-video-url"
                      type="text"
                      value={formData.videoUrl}
                      onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-border dark:border-border outline-none focus:border-primary transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="aula-audio-url" className="block text-sm font-semibold text-foreground dark:text-muted-foreground mb-2">URL do Áudio de Listening</label>
                  <div className="relative flex flex-wrap gap-2">
                    <Headphones className="absolute left-3 top-3.5 text-muted-foreground dark:text-muted-foreground" size={18} />
                    <input
                      id="aula-audio-url"
                      type="text"
                      value={formData.audioUrl}
                      onChange={(e) => setFormData({ ...formData, audioUrl: e.target.value })}
                      placeholder="https://.../listening.mp3"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-border dark:border-border outline-none focus:border-primary transition"
                    />
                    <label className="flex min-h-11 cursor-pointer shrink-0 items-center gap-2 rounded-lg bg-muted px-4 py-3 text-sm font-semibold text-foreground transition hover:bg-border/60 dark:bg-muted dark:text-muted-foreground">
                      <Upload size={16} />
                      <span>Enviar</span>
                      <input
                        type="file"
                        accept="audio/webm,audio/ogg,audio/mpeg,audio/wav,audio/mp4"
                        aria-label="Enviar arquivo de áudio da aula"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.currentTarget.value = "";
                          if (!file) return;
                          try {
                            const payload = new FormData();
                            payload.append("file", file);
                            payload.append("context", "lesson-audio");
                            const response = await fetch("/api/upload", { method: "POST", body: payload });
                            const result = await response.json();
                            if (!response.ok) throw new Error(result.error || "Falha ao enviar áudio");
                            setFormData((current) => ({ ...current, audioUrl: result.url }));
                            toast.success(`Áudio ${file.name} enviado e vinculado ao formulário.`);
                          } catch (error) {
                            toast.error(error instanceof Error ? error.message : "Erro ao enviar áudio.");
                          }
                        }}
                      />
                    </label>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground dark:text-muted-foreground">Aceita MP3, WAV, OGG, WebM ou MP4, com limite de 15 MB.</p>
                </div>

                <div>
                  <label htmlFor="aula-duracao" className="block text-sm font-semibold text-foreground dark:text-muted-foreground mb-2">Duração (minutos)</label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-3.5 text-muted-foreground dark:text-muted-foreground" size={18} />
                    <input
                      id="aula-duracao"
                      type="number"
                      value={formData.duration}
                      onChange={(e) => setFormData({ ...formData, duration: Number(e.target.value) })}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-border dark:border-border outline-none focus:border-primary transition"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="aula-material-url" className="block text-sm font-semibold text-foreground dark:text-muted-foreground mb-2">Material de Apoio (PDF / Worksheet / Exercício)</label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative min-w-0 flex-1">
                    <FileText className="absolute left-3 top-3.5 text-muted-foreground dark:text-muted-foreground" size={18} />
                    <input
                      id="aula-material-url"
                      type="text"
                      value={formData.materialUrl}
                      onChange={(e) => setFormData({ ...formData, materialUrl: e.target.value })}
                      placeholder="URL do PDF ou anexo (ex: /materiais/50-frases-para-o-dia-a-dia-a1-a2.pdf)"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-border dark:border-border outline-none focus:border-primary transition bg-white dark:bg-card"
                    />
                  </div>
                  <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-muted px-5 py-3 text-sm font-semibold text-foreground transition hover:bg-border/60 dark:bg-muted dark:text-muted-foreground">
                    <Upload size={18} />
                    <span>{uploadingMaterial ? "Carregando..." : "Carregar Arquivo"}</span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.zip,.mp3"
                      aria-label="Carregar arquivo de material de apoio"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.currentTarget.value = "";
                        if (!file) return;
                        try {
                          setUploadingMaterial(true);
                          const payload = new FormData();
                          payload.append("file", file);
                          payload.append("context", "lesson-material");
                          const response = await fetch("/api/upload", { method: "POST", body: payload });
                          const result = await response.json();
                          if (!response.ok) throw new Error(result.error || "Falha ao carregar o material");
                          setFormData((current) => ({ ...current, materialUrl: result.url }));
                          toast.success(`Arquivo ${file.name} carregado e pronto para vinculação.`);
                        } catch (error) {
                          toast.error(error instanceof Error ? error.message : "Erro ao carregar material.");
                        } finally {
                          setUploadingMaterial(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="aula-resumo" className="block text-sm font-semibold text-foreground dark:text-muted-foreground mb-2">Resumo ou Roteiro da Aula</label>
                <textarea
                  id="aula-resumo"
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Breve descrição dos tópicos abordados nesta aula..."
                  className="w-full p-4 rounded-xl border border-border dark:border-border outline-none focus:border-primary transition resize-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-6 rounded-lg border border-primary/15 bg-primary/5 p-5 md:grid-cols-2 dark:border-brand-900/50 dark:bg-brand-950/15">
                <div>
                  <label htmlFor="aula-objetivos" className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground dark:text-muted-foreground"><Target size={16} className="text-primary" /> Objetivos de aprendizagem</label>
                  <textarea
                    id="aula-objetivos"
                    rows={4}
                    value={formData.learningObjectives}
                    onChange={(e) => setFormData({ ...formData, learningObjectives: e.target.value })}
                    placeholder={"Um objetivo por linha.\nEx.: Usar o Simple Present para descrever rotinas."}
                    className="w-full resize-none rounded-xl border border-border p-4 text-sm outline-none transition focus:border-primary dark:border-border dark:bg-card"
                  />
                  <p className="mt-2 text-xs text-muted-foreground dark:text-muted-foreground">Declare o que o estudante deverá compreender ou conseguir fazer ao final da aula.</p>
                </div>
                <div>
                  <label htmlFor="aula-evidencias" className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground dark:text-muted-foreground"><ClipboardCheck size={16} className="text-primary" /> Evidências de aprendizagem</label>
                  <textarea
                    id="aula-evidencias"
                    rows={4}
                    value={formData.evidenceOfLearning}
                    onChange={(e) => setFormData({ ...formData, evidenceOfLearning: e.target.value })}
                    placeholder={"Uma evidência por linha.\nEx.: Produzir três frases contextualizadas sobre a própria rotina."}
                    className="w-full resize-none rounded-xl border border-border p-4 text-sm outline-none transition focus:border-primary dark:border-border dark:bg-card"
                  />
                  <p className="mt-2 text-xs text-muted-foreground dark:text-muted-foreground">Indique produções ou desempenhos observáveis que demonstram a aprendizagem.</p>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-4 pt-4 border-t border-border dark:border-border">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="min-h-11 px-6 py-3 rounded-lg border border-border dark:border-border text-foreground dark:text-foreground font-semibold hover:bg-muted transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-11 px-6 py-3 rounded-lg bg-[#B5121B] hover:bg-[#8F0E15] text-white font-bold transition flex items-center gap-2 shadow-md shadow-primary/20 disabled:opacity-50"
                >
                  {saving && <Loader2 className="animate-spin" size={18} />}
                  Salvar Aula & Material
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Lista de Aulas Cadastradas */}
        <div className="bg-white dark:bg-card rounded-lg border border-border dark:border-border shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border dark:border-border flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-foreground dark:text-foreground">Aulas Cadastradas no Curso ({lessons.length})</h2>
            <span className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground uppercase">Hierarquia Ativa</span>
          </div>

          {loadingLessons ? (
            <div className="p-12 text-center text-muted-foreground dark:text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="animate-spin text-primary" size={24} />
              <span>Carregando aulas...</span>
            </div>
          ) : lessonsError ? (
            <div className="p-12 text-center" role="alert">
              <p className="font-semibold text-primary">Não foi possível carregar as aulas deste curso: {lessonsError}</p>
              <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">Isso não quer dizer que o curso esteja sem aulas.</p>
              <button type="button" onClick={retryLessons} className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-primary/40 px-4 py-2 font-bold text-primary hover:bg-primary/5">Tentar novamente</button>
            </div>
          ) : lessons.length === 0 ? (
            <div className="empty-state p-12 space-y-2">
              <BookOpen size={48} className="mx-auto text-muted-foreground dark:text-muted-foreground" />
              <p className="text-muted-foreground dark:text-muted-foreground font-medium">Nenhuma aula cadastrada para este curso ainda.</p>
            </div>
          ) : (
            <div className="divide-y divide-border dark:divide-border">
              {lessonsPagination.pageItems.map(({ lesson, index }) => (
                <div key={lesson.id} className="flex flex-col justify-between gap-4 p-6 transition hover:bg-muted/60 dark:hover:bg-stone-800/60 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="w-10 h-10 shrink-0 rounded-lg bg-primary/5 text-primary font-bold flex items-center justify-center text-sm">
                      {index + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase text-primary bg-primary/5 px-2.5 py-0.5 rounded-full">
                          {lesson.moduleTitle || "Módulo Geral"}
                        </span>
                        {lesson.completeness?.isEmpty ? (
                          <span className="text-xs font-bold text-warn-800 bg-warn-100 dark:bg-warn-950/40 dark:text-warn-200 px-2.5 py-0.5 rounded-full">
                            Sem conteúdo — aluno não conclui
                          </span>
                        ) : lesson.completeness && lesson.completeness.missing.length > 0 ? (
                          <span className="text-xs font-semibold text-warn-700 bg-warn-50 dark:bg-warn-950/40 dark:text-warn-300 px-2.5 py-0.5 rounded-full">
                            Falta: {lesson.completeness.missing.join(", ")}
                          </span>
                        ) : null}
                        {lesson.materialUrl && (
                          <span className="text-xs font-semibold text-success-700 bg-success-50 dark:bg-success-950/40 dark:text-success-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                            <FileText size={12} /> Material Anexado
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-foreground dark:text-foreground mt-1 break-words">{lesson.title}</h3>
                      <p className="text-xs text-muted-foreground dark:text-muted-foreground break-words">{lesson.description || "Sem descrição informada."}</p>
                      {(lesson.pedagogy?.learningObjectives.length || lesson.pedagogy?.evidenceOfLearning.length) ? (
                        <div className="mt-3 grid gap-2 text-xs text-muted-foreground dark:text-muted-foreground sm:grid-cols-2">
                          {lesson.pedagogy.learningObjectives.length > 0 && <p className="flex items-start gap-1.5"><Target size={14} className="mt-0.5 shrink-0 text-primary" /><span><strong>Objetivos:</strong> {lesson.pedagogy.learningObjectives.length}</span></p>}
                          {lesson.pedagogy.evidenceOfLearning.length > 0 && <p className="flex items-start gap-1.5"><ClipboardCheck size={14} className="mt-0.5 shrink-0 text-primary" /><span><strong>Evidências:</strong> {lesson.pedagogy.evidenceOfLearning.length}</span></p>}
                        </div>
                      ) : <p className="mt-2 text-xs font-medium text-warn-700 dark:text-warn-300">Objetivos e evidências ainda não declarados.</p>}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openPedagogyEditor(lesson)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/5 px-3 text-sm font-bold text-primary transition hover:bg-primary/10 dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-200"
                      aria-label={`Editar objetivos e evidências da aula ${lesson.title}`}
                      aria-haspopup="dialog"
                    >
                      <Pencil size={14} /> Proposta pedagógica
                    </button>
                    <button type="button" onClick={() => setPendingLessonAction({ lesson, action: "trash" })} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/30 px-3 text-sm font-bold text-primary transition hover:bg-primary/5" aria-label={`Excluir aula ${lesson.title}`}><Trash2 size={15} /> Excluir</button>
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => moveLesson(index, "up")}
                        disabled={index === 0}
                        aria-label={`Mover aula ${lesson.title} para cima`}
                        className="flex h-11 w-11 items-center justify-center rounded-lg bg-muted text-foreground transition hover:bg-border/60 disabled:opacity-30 dark:bg-muted dark:text-foreground"
                      >
                        <ChevronUp size={18} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLesson(index, "down")}
                        disabled={index === lessons.length - 1}
                        aria-label={`Mover aula ${lesson.title} para baixo`}
                        className="flex h-11 w-11 items-center justify-center rounded-lg bg-muted text-foreground transition hover:bg-border/60 disabled:opacity-30 dark:bg-muted dark:text-foreground"
                      >
                        <ChevronDown size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="px-6 pb-6"><ListPagination {...lessonsPagination} onPageChange={lessonsPagination.setPage} itemLabel="aulas" /></div>
        </div>

        <section className="bg-white dark:bg-card rounded-lg border border-border dark:border-border shadow-sm overflow-hidden" aria-label="Lixeira de aulas">
          <div className="p-6 border-b border-border dark:border-border flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-foreground dark:text-foreground">Lixeira de aulas ({trashLessons.length})</h2>
            <span className="text-xs font-semibold text-muted-foreground uppercase">Restaurar ou excluir definitivamente</span>
          </div>
          {trashLessons.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nenhuma aula na lixeira deste curso.</p> : (
            <div className="divide-y divide-border dark:divide-border">
              {trashLessons.map((lesson) => (
                <div key={lesson.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><p className="text-xs font-bold uppercase text-primary">{lesson.moduleTitle || "Módulo de origem"}</p><h3 className="break-words font-bold text-foreground">{lesson.title}</h3></div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => setPendingLessonAction({ lesson, action: "restore" })} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-success-300 px-3 text-sm font-bold text-success-700 hover:bg-success-50"><RotateCcw size={15} /> Restaurar</button>
                    <button type="button" onClick={() => setPendingLessonAction({ lesson, action: "permanent" })} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#B5121B] px-3 text-sm font-bold text-white hover:bg-[#8F0E15]"><Trash2 size={15} /> Excluir definitivamente</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {pendingLessonAction && (
          <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingLesson) setPendingLessonAction(null); }}>
            <div ref={lessonActionRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="lesson-delete-title" className="modal-panel w-full max-w-lg rounded-lg bg-card p-6 text-card-foreground shadow-2xl outline-none">
              <h2 id="lesson-delete-title" className="text-xl font-black text-foreground">{pendingLessonAction.action === "trash" ? "Mover aula para a lixeira?" : pendingLessonAction.action === "restore" ? "Restaurar aula?" : "Excluir aula definitivamente?"}</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {pendingLessonAction.impactMessage || (pendingLessonAction.action === "trash"
                  ? <>A aula <strong className="text-foreground">{pendingLessonAction.lesson.title}</strong> sai do curso e quem está matriculado perde o acesso a ela enquanto estiver na lixeira. Progresso e anotações ficam guardados e voltam se você restaurar.</>
                  : pendingLessonAction.action === "restore"
                    ? <>A aula <strong className="text-foreground">{pendingLessonAction.lesson.title}</strong> volta ao módulo de origem.</>
                    : <>A aula <strong className="text-foreground">{pendingLessonAction.lesson.title}</strong> será apagada para sempre. Progresso ou anotações de aluno bloqueiam esta ação.</>)}
              </p>
              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button type="button" disabled={deletingLesson} onClick={() => setPendingLessonAction(null)} className="min-h-11 rounded-lg border border-border px-4 text-sm font-bold">Cancelar</button>
                <button type="button" disabled={deletingLesson} onClick={() => void runLessonAction(Boolean(pendingLessonAction.impactMessage))} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#B5121B] px-5 text-sm font-bold text-white hover:bg-[#8F0E15] disabled:opacity-60">{deletingLesson && <Loader2 size={16} className="animate-spin" />}{pendingLessonAction.impactMessage ? "Confirmar mesmo assim" : pendingLessonAction.action === "trash" ? "Mover para a lixeira" : pendingLessonAction.action === "restore" ? "Restaurar" : "Excluir definitivamente"}</button>
              </div>
            </div>
          </div>
        )}

        {editingPedagogy && (
          <div
            className="modal-overlay" role="presentation"
            onMouseDown={(event) => { if (event.target === event.currentTarget && !savingPedagogy) setEditingPedagogy(null); }}
          >
          <form
            ref={pedagogyRef}
            tabIndex={-1}
            onSubmit={savePedagogy}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pedagogy-editor-title"
            className="modal-panel w-full max-w-3xl rounded-lg border border-border bg-card p-5 text-card-foreground shadow-2xl outline-none sm:p-6"
          >
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-primary">Proposta pedagógica da aula</p>
                <h2 id="pedagogy-editor-title" className="mt-1 text-xl font-bold text-foreground dark:text-foreground break-words">{editingPedagogy.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">A atualização preserva o roteiro e os materiais já associados.</p>
              </div>
              <button type="button" onClick={() => setEditingPedagogy(null)} disabled={savingPedagogy} className="inline-flex min-h-11 items-center justify-center gap-1.5 self-start rounded-lg border border-border px-3 text-sm font-bold text-foreground transition hover:bg-muted disabled:opacity-50 dark:border-border dark:text-foreground"><X size={15} /> Fechar</button>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <label htmlFor="pedagogia-objetivos" className="block text-sm font-semibold text-foreground dark:text-muted-foreground">Objetivos de aprendizagem<textarea id="pedagogia-objetivos" autoFocus rows={5} value={pedagogyDraft.learningObjectives} onChange={(event) => setPedagogyDraft((current) => ({ ...current, learningObjectives: event.target.value }))} className="mt-2 w-full resize-none rounded-xl border border-border p-3 text-sm outline-none focus:border-primary dark:border-border dark:bg-background" /></label>
              <label htmlFor="pedagogia-evidencias" className="block text-sm font-semibold text-foreground dark:text-muted-foreground">Evidências de aprendizagem<textarea id="pedagogia-evidencias" rows={5} value={pedagogyDraft.evidenceOfLearning} onChange={(event) => setPedagogyDraft((current) => ({ ...current, evidenceOfLearning: event.target.value }))} className="mt-2 w-full resize-none rounded-xl border border-border p-3 text-sm outline-none focus:border-primary dark:border-border dark:bg-background" /></label>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-3"><button type="button" onClick={() => setEditingPedagogy(null)} disabled={savingPedagogy} className="min-h-11 rounded-lg border border-border px-4 text-sm font-bold text-foreground transition hover:bg-muted dark:border-border dark:text-foreground">Cancelar</button><button type="submit" disabled={savingPedagogy} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#B5121B] px-5 text-sm font-bold text-white transition hover:bg-[#8F0E15] disabled:opacity-60">{savingPedagogy && <Loader2 size={16} className="animate-spin" />} Salvar proposta</button></div>
          </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminAulasPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-muted/60 dark:bg-card/60 py-12 px-4" role="status"><p className="text-center text-sm font-semibold text-muted-foreground">Carregando aulas...</p></div>}>
      <AdminAulasContent />
    </Suspense>
  );
}
