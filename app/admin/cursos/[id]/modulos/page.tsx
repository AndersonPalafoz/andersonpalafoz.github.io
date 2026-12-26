"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, BookOpen, Loader2, GripVertical, ChevronUp, ChevronDown, AlertCircle, Trash2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useModalA11y } from "@/components/use-modal-a11y";

interface Module {
  id: number;
  title: string;
  order: number;
  lessonCount?: number;
}

export default function AdminCourseModulesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const courseId = parseInt(id, 10);

  const [course, setCourse] = useState<any>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [showModuleModal, setShowModuleModal] = useState(false);
  const moduleModalRef = useModalA11y(showModuleModal, () => { if (!saving) setShowModuleModal(false); });
  const [trashModules, setTrashModules] = useState<Module[]>([]);
  const [pendingModuleAction, setPendingModuleAction] = useState<{ module: Module; action: "trash" | "restore" | "permanent"; impactMessage?: string } | null>(null);
  const [deletingModule, setDeletingModule] = useState(false);
  const moduleActionRef = useModalA11y(Boolean(pendingModuleAction), () => { if (!deletingModule) setPendingModuleAction(null); });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        const resCourses = await fetch("/api/admin/courses");
        const coursesData = await resCourses.json();
        const found = (coursesData || []).find((c: any) => c.id === courseId);
        setCourse(found);

        const resMods = await fetch(`/api/admin/courses/${courseId}/modules`);
        if (!resMods.ok) throw new Error("Não foi possível carregar os módulos");
        const modsData = await resMods.json();
        setModules(modsData.modules || []);
        const resTrash = await fetch(`/api/admin/courses/${courseId}/modules?mode=trash`);
        const trashData = await resTrash.json().catch(() => ({}));
        if (resTrash.ok) setTrashModules(trashData.modules || []);
        setError(null);
      } catch (err) {
        console.error("Erro ao carregar dados do curso:", err);
        setError(err instanceof Error ? err.message : "Não foi possível carregar a estrutura do curso.");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [courseId, reload]);

  const runModuleAction = async (confirmImpact = false) => {
    if (!pendingModuleAction) return;
    const { module: target, action } = pendingModuleAction;
    setDeletingModule(true);
    try {
      const params = new URLSearchParams({ moduleId: String(target.id) });
      if (action === "permanent") params.set("permanent", "true");
      if (action === "restore") params.set("restore", "true");
      if (confirmImpact) params.set("confirmImpact", "true");
      const response = await fetch(`/api/admin/courses/${courseId}/modules?${params}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (String(data.code || "").includes("CONFIRM_IMPACT")) {
          setPendingModuleAction({ module: target, action, impactMessage: data.error });
          return;
        }
        throw new Error(data.error || "Não foi possível concluir a ação.");
      }
      toast.success(data.message || "Ação concluída.");
      setPendingModuleAction(null);
      window.dispatchEvent(new Event("trash-updated"));
      setReload((value) => value + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível concluir a ação.");
    } finally {
      setDeletingModule(false);
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModuleTitle.trim()) {
      toast.error("Digite o título do módulo.");
      return;
    }

    try {
      setSaving(true);
      const res = await fetch(`/api/admin/courses/${courseId}/modules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newModuleTitle,
          order: modules.length + 1,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (!data.module?.id) throw new Error("Resposta inválida ao criar módulo");
        toast.success("Módulo criado com sucesso!");
        setModules((current) => [...current, data.module]);
        setNewModuleTitle("");
      } else {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Não foi possível criar o módulo");
      }
    } catch (err) {
      console.error("Erro ao criar módulo:", err);
      toast.error("Erro ao criar módulo.");
    } finally {
      setSaving(false);
    }
  };

  const moveModule = async (index: number, direction: "up" | "down") => {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= modules.length || saving) return;
    const previous = modules;
    const updated = [...modules];
    [updated[index], updated[newIndex]] = [updated[newIndex], updated[index]];
    const reindexed = updated.map((module, moduleIndex) => ({ ...module, order: moduleIndex + 1 }));
    setModules(reindexed);
    setSaving(true);

    try {
      toast.loading("Salvando nova ordem dos módulos...", { id: "reorder-mod" });
      const response = await fetch(`/api/admin/courses/${courseId}/modules`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleIds: reindexed.map((module) => module.id) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar a ordem");
      setModules(data.modules || reindexed);
      toast.success("Ordem dos módulos alterada e salva com sucesso!", { id: "reorder-mod" });
    } catch (error) {
      setModules(previous);
      toast.error(error instanceof Error ? error.message : "Erro ao salvar ordem.", { id: "reorder-mod" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background px-4 py-8 sm:px-8 lg:px-12" aria-busy="true" aria-label="Carregando estrutura do curso">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="h-11 animate-pulse rounded-lg bg-muted" />
          <div className="space-y-3 rounded-lg border border-border bg-card p-6 shadow-sm sm:p-8">
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
            <div className="h-9 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="space-y-3 rounded-lg border border-border bg-card p-6 shadow-sm">
            <div className="h-6 w-48 animate-pulse rounded bg-muted" />
            {Array.from({ length: 3 }).map((_, index) => <div key={index} className="h-16 animate-pulse rounded-lg bg-muted" />)}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background px-4 py-12 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-2xl rounded-lg border border-primary/25 bg-primary/5 p-6 text-brand-900 dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-100" role="alert">
          <div className="flex items-start gap-3"><AlertCircle className="mt-0.5 shrink-0" size={20} /><div><h1 className="font-black">Não foi possível carregar a estrutura do curso</h1><p className="mt-2 text-sm">{error}</p><Link href="/admin/cursos" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-[#8F0E15]">Voltar para cursos</Link></div></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4 md:px-8 lg:px-12">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Breadcrumbs Hierárquicos */}
        <nav aria-label="Trilha de navegação" className="flex flex-wrap items-center gap-2 bg-card text-sm text-muted-foreground text-card-foreground px-6 py-3 rounded-lg border border-border shadow-sm">
          <Link href="/admin" className="inline-flex min-h-11 items-center font-medium hover:text-primary">Painel Admin</Link>
          <span>/</span>
          <Link href="/admin/cursos" className="inline-flex min-h-11 items-center font-medium hover:text-primary">Cursos</Link>
          <span>/</span>
          <span className="text-foreground font-bold">Módulos do Curso</span>
        </nav>

        <div className="flex flex-col gap-4 bg-card sm:flex-row sm:items-center sm:justify-between text-card-foreground p-6 rounded-lg border border-border shadow-sm">
          <div>
            <Link href="/admin/cursos" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
              <ArrowLeft size={16} /> Voltar para Cursos
            </Link>
            <span className="bg-primary/10 dark:bg-primary/15 text-primary dark:text-brand-300 px-3 py-1 rounded-lg text-xs font-bold uppercase">
              Hierarquia: Curso → Módulos → Aulas
            </span>
            <h1 className="mt-2 break-words text-3xl font-bold text-foreground">
              {course ? course.title : `Curso #${courseId}`}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Gerencie e reordene os módulos pedagógicos deste curso. Use as setas para mover rapidamente.
            </p>
          </div>
          <Link href="/admin/cursos" className="btn-dark inline-flex min-h-11 shrink-0 items-center justify-center px-5 py-2.5 text-sm">Concluir Estrutura</Link>
        </div>

        {/* Ação destacada para adicionar módulo */}
        <section className="flex flex-col gap-4 rounded-lg border border-primary/15 dark:border-brand-900/50 bg-brand-50 dark:bg-primary/10 p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between md:p-8">
          <div><p className="section-kicker">Módulos do curso</p><h2 className="mt-2 text-xl font-black text-foreground">{modules.length === 0 ? "Construa o primeiro módulo do curso" : `Adicione outro módulo (${modules.length} ${modules.length === 1 ? "módulo" : "módulos"} neste curso)`}</h2><p className="mt-1 text-sm text-muted-foreground">{modules.length === 0 ? "Depois de criar o módulo, você poderá adicionar e ordenar as aulas correspondentes." : "O novo módulo entra no fim da lista; depois você adiciona e ordena as aulas dele."}</p></div>
          <button type="button" onClick={() => setShowModuleModal(true)} className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-black text-white shadow-sm transition hover:bg-[#8F0E15]"><Plus size={18} /> Adicionar módulo</button>
        </section>

        {/* Lista de Módulos com Reordenação */}
        <div className="bg-card text-card-foreground rounded-lg border border-border shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border flex items-center justify-between">
            <h3 className="text-lg font-bold text-foreground">Módulos Estruturados ({modules.length})</h3>
            <span className="text-xs font-semibold uppercase text-muted-foreground">Reordene pelas setas</span>
          </div>

          {modules.length === 0 ? (
            <div className="empty-state p-12 space-y-3">
              <BookOpen size={48} className="mx-auto text-muted-foreground/60" />
              <p className="text-muted-foreground font-medium">Nenhum módulo criado para este curso ainda.</p>
            </div>
          ) : (
            <div className="divide-y divide-border/70">
              {modules.map((mod, index) => (
                <div key={mod.id || index} className="flex flex-col gap-4 p-5 transition hover:bg-muted/60 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                    <div aria-hidden="true" className="shrink-0 text-muted-foreground">
                      <GripVertical size={20} />
                    </div>
                    <div className="w-10 h-10 rounded-lg bg-primary/5 dark:bg-primary/15 text-primary dark:text-brand-300 font-bold flex items-center justify-center text-sm">
                      {index + 1}
                    </div>
                    <div>
                      <h4 className="break-words font-bold text-foreground">{mod.title}</h4>
                      <p className="text-xs text-muted-foreground">Módulo #{index + 1} • {mod.lessonCount ?? 0} aula(s)</p>
                    </div>
                  </div>
                  <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:gap-3">
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={() => moveModule(index, "up")}
                        disabled={index === 0}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-30"
                        title="Mover para cima"
                        aria-label={`Mover ${mod.title} para cima`}
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        onClick={() => moveModule(index, "down")}
                        disabled={index === modules.length - 1}
                        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-2 text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-30"
                        title="Mover para baixo"
                        aria-label={`Mover ${mod.title} para baixo`}
                      >
                        <ChevronDown size={14} />
                      </button>
                    </div>
                    <Link href={`/admin/aulas?courseId=${courseId}`} className="inline-flex min-h-11 items-center rounded-lg bg-muted px-4 py-2 text-xs font-semibold text-foreground transition hover:bg-muted/80">Gerenciar Aulas</Link>
                    <button type="button" onClick={() => setPendingModuleAction({ module: mod, action: "trash" })} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/30 px-3 text-xs font-bold text-primary hover:bg-primary/5" aria-label={`Excluir módulo ${mod.title}`}><Trash2 size={15} /> Excluir</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <section className="bg-card text-card-foreground rounded-lg border border-border shadow-sm overflow-hidden" aria-label="Lixeira de módulos">
          <div className="p-6 border-b border-border flex items-center justify-between gap-2"><h3 className="text-lg font-bold text-foreground">Lixeira de módulos ({trashModules.length})</h3><span className="text-xs font-semibold uppercase text-muted-foreground">Restaurar ou excluir definitivamente</span></div>
          {trashModules.length === 0 ? <p className="p-6 text-sm text-muted-foreground">Nenhum módulo na lixeira deste curso.</p> : (
            <div className="divide-y divide-border/70">{trashModules.map((mod) => (
              <div key={mod.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0"><h4 className="break-words font-bold text-foreground">{mod.title}</h4><p className="text-xs text-muted-foreground">{mod.lessonCount ?? 0} aula(s) guardada(s)</p></div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setPendingModuleAction({ module: mod, action: "restore" })} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-success-300 px-3 text-xs font-bold text-success-700 hover:bg-success-50"><RotateCcw size={15} /> Restaurar</button>
                  <button type="button" onClick={() => setPendingModuleAction({ module: mod, action: "permanent" })} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-white hover:bg-[#8F0E15]"><Trash2 size={15} /> Excluir definitivamente</button>
                </div>
              </div>
            ))}</div>
          )}
        </section>
      </div>
      {pendingModuleAction && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingModule) setPendingModuleAction(null); }}>
          <div ref={moduleActionRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="module-delete-title" className="modal-panel w-full max-w-lg rounded-lg bg-card p-6 text-card-foreground shadow-2xl outline-none">
            <h2 id="module-delete-title" className="text-xl font-black text-foreground">{pendingModuleAction.action === "trash" ? "Mover módulo para a lixeira?" : pendingModuleAction.action === "restore" ? "Restaurar módulo?" : "Excluir módulo definitivamente?"}</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{pendingModuleAction.impactMessage || (pendingModuleAction.action === "trash" ? <>O módulo <strong className="text-foreground">{pendingModuleAction.module.title}</strong> e suas {pendingModuleAction.module.lessonCount ?? 0} aula(s) saem do curso. Quem está matriculado perde o acesso enquanto estiver na lixeira; progresso e anotações ficam guardados.</> : pendingModuleAction.action === "restore" ? <>O módulo <strong className="text-foreground">{pendingModuleAction.module.title}</strong> volta ao curso com suas aulas.</> : <>O módulo <strong className="text-foreground">{pendingModuleAction.module.title}</strong> e suas aulas serão apagados para sempre. Progresso ou anotações de aluno bloqueiam esta ação.</>)}</p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button type="button" disabled={deletingModule} onClick={() => setPendingModuleAction(null)} className="min-h-11 rounded-lg border border-border px-4 text-sm font-bold">Cancelar</button>
              <button type="button" disabled={deletingModule} onClick={() => void runModuleAction(Boolean(pendingModuleAction.impactMessage))} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-white hover:bg-[#8F0E15] disabled:opacity-60">{deletingModule && <Loader2 size={16} className="animate-spin" />}{pendingModuleAction.impactMessage ? "Confirmar mesmo assim" : pendingModuleAction.action === "trash" ? "Mover para a lixeira" : pendingModuleAction.action === "restore" ? "Restaurar" : "Excluir definitivamente"}</button>
            </div>
          </div>
        </div>
      )}
      {showModuleModal && <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setShowModuleModal(false); }}><div ref={moduleModalRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="module-modal-title" className="modal-panel w-full max-w-lg rounded-lg bg-card p-6 text-card-foreground shadow-lg outline-none sm:p-8"><div className="flex items-start justify-between gap-4"><div><p className="section-kicker">Novo módulo</p><h2 id="module-modal-title" className="mt-2 text-2xl font-black text-foreground">Adicionar módulo ao curso</h2><p className="mt-2 text-sm text-muted-foreground">Use um título claro para orientar a progressão pedagógica do aluno.</p></div><button type="button" onClick={() => setShowModuleModal(false)} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-2xl leading-none text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Fechar modal">×</button></div><form onSubmit={async (event) => { await handleCreateModule(event); if (newModuleTitle.trim()) setShowModuleModal(false); }} className="mt-6 space-y-4"><label htmlFor="new-module-title" className="text-xs font-black uppercase tracking-widest text-muted-foreground">Título do módulo</label><input id="new-module-title" type="text" required autoFocus value={newModuleTitle} onChange={(event) => setNewModuleTitle(event.target.value)} placeholder="Ex.: Fundamentos da comunicação" className="h-12 w-full rounded-lg border border-border px-4 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /><div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setShowModuleModal(false)} className="h-11 rounded-lg border border-border px-5 text-sm font-bold text-foreground hover:bg-muted/60">Cancelar</button><button type="submit" disabled={saving} className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-white hover:bg-[#8F0E15] disabled:opacity-60">{saving ? <Loader2 className="animate-spin" size={17} /> : <Plus size={17} />} Criar módulo</button></div></form></div></div>}
    </div>
  );
}
