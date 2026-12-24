"use client";

import { useState, useMemo } from "react";
import { Trash2, RotateCcw, AlertCircle, Loader2, Search, CheckSquare, Square, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useModalA11y } from "@/components/use-modal-a11y";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface Course {
  id: number;
  title: string;
  level: string;
  category?: string | null;
  deletedAt?: string | null;
}

export function ProfessorCoursesTrashManager({ initialCourses }: { initialCourses: Course[] }) {
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [trash, setTrash] = useState<Course[]>([]);
  const [loadingTrash, setLoadingTrash] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"active" | "trash">("active");

  // Estados da lixeira avançada
  const [trashSearch, setTrashSearch] = useState("");
  const [trashLevelFilter, setTrashLevelFilter] = useState("all");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmModal, setConfirmModal] = useState<{ isOpen: boolean; type: "single" | "batch"; permanent: boolean; id?: number; title?: string }>({
    isOpen: false,
    type: "single",
    permanent: false,
  });
  const confirmPanelRef = useModalA11y(confirmModal.isOpen, () =>
    setConfirmModal({ isOpen: false, type: "single", permanent: false }),
  );

  const [trashError, setTrashError] = useState("");
  const [trashLoaded, setTrashLoaded] = useState(false);
  const loadTrash = async () => {
    try {
      setLoadingTrash(true);
      const res = await fetch("/api/admin/courses?mode=trash", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Erro ao carregar lixeira.");
      setTrash(Array.isArray(data) ? data : []);
      setTrashError("");
      setTrashLoaded(true);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Erro ao carregar lixeira.";
      setTrashError(message);
      toast.error(message);
    } finally {
      setLoadingTrash(false);
    }
  };
  const [pendingSoftDelete, setPendingSoftDelete] = useState<{ id: number; title: string; impactMessage?: string } | null>(null);
  const handleSoftDelete = async (id: number, title: string, confirmImpact = false) => {
    try {
      setActionLoading(id);
      const res = await fetch(`/api/admin/courses?id=${id}${confirmImpact ? "&confirmImpact=true" : ""}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data?.code === "COURSE_TRASH_CONFIRM_IMPACT") {
          setPendingSoftDelete({ id, title, impactMessage: data.error });
          return;
        }
        throw new Error(data?.error || "Erro ao enviar para a lixeira.");
      }
      setCourses((prev) => prev.filter((c) => c.id !== id));
      toast.success(`Curso "${title}" enviado para a lixeira com sucesso!`);
      void loadTrash();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao mover para a lixeira.");
    } finally {
      setActionLoading(null);
    }
  };

  const executeConfirmedAction = async () => {
    const { type, permanent, id } = confirmModal;
    setConfirmModal({ isOpen: false, type: "single", permanent: false });

    try {
      if (type === "single" && id !== undefined) {
        setActionLoading(id);
        if (permanent) {
          const res = await fetch(`/api/admin/courses?id=${id}&permanent=true`, { method: "DELETE" });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data?.error || "Falha ao excluir permanentemente.");
          }
          setTrash((prev) => prev.filter((c) => c.id !== id));
          toast.success("Curso excluído permanentemente do sistema.");
        }
      } else if (type === "batch") {
        if (permanent) {
          const results = await Promise.all(selectedIds.map((courseId) => fetch(`/api/admin/courses?id=${courseId}&permanent=true`, { method: "DELETE" })));
          if (results.some((res) => !res.ok)) throw new Error("Alguns cursos não puderam ser excluídos. Atualize a lixeira e tente de novo.");
          setTrash((prev) => prev.filter((c) => !selectedIds.includes(c.id)));
          toast.success(selectedIds.length === 1 ? "1 curso excluído permanentemente." : `${selectedIds.length} cursos excluídos permanentemente.`);
        } else {
          const results = await Promise.all(selectedIds.map((courseId) => fetch(`/api/admin/courses?id=${courseId}&restore=true`, { method: "DELETE" })));
          if (results.some((res) => !res.ok)) throw new Error("Alguns cursos não puderam ser restaurados. Atualize a lixeira e tente de novo.");
          toast.success(selectedIds.length === 1 ? "1 curso restaurado com sucesso!" : `${selectedIds.length} cursos restaurados com sucesso!`);
          window.location.reload();
        }
        setSelectedIds([]);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao executar ação em lote.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRestoreSingle = async (id: number, title: string) => {
    try {
      setActionLoading(id);
      const res = await fetch(`/api/admin/courses?id=${id}&restore=true`, { method: "DELETE" });
      if (!res.ok) throw new Error("Falha ao restaurar curso.");
      setTrash((prev) => prev.filter((c) => c.id !== id));
      toast.success(`Curso "${title}" restaurado com sucesso!`);
      window.location.reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao restaurar curso.");
    } finally {
      setActionLoading(null);
    }
  };

  const filteredTrash = useMemo(() => {
    const query = trashSearch.trim().toLowerCase();
    return trash.filter((course) => {
      const matchLevel = trashLevelFilter === "all" || course.level === trashLevelFilter;
      if (!matchLevel) return false;
      if (!query) return true;
      return course.title.toLowerCase().includes(query) || (course.category && course.category.toLowerCase().includes(query));
    });
  }, [trash, trashSearch, trashLevelFilter]);

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredTrash.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTrash.map((c) => c.id));
    }
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  return (
    <div className="surface-card p-6 sm:p-8 rounded-lg border border-border/70 bg-card space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-black text-foreground">Gestão e Lixeira de Cursos</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Na lixeira, o curso sai do catálogo e o aluno matriculado perde o acesso, mas módulos e aulas ficam guardados para restaurar. Excluir definitivamente é outra ação, sem volta.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-pressed={activeTab === "active"} onClick={() => setActiveTab("active")}
            className={`min-h-11 px-4 py-2 rounded-lg text-base font-bold transition ${activeTab === "active" ? "bg-primary text-white shadow-sm" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            Cursos Ativos ({courses.length})
          </button>
          <button type="button" aria-pressed={activeTab === "trash"} onClick={() => {
              setActiveTab("trash");
              void loadTrash();
            }}
            className={`min-h-11 px-4 py-2 rounded-lg text-base font-bold transition flex items-center gap-1.5 ${activeTab === "trash" ? "bg-primary text-white shadow-sm" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
          >
            <Trash2 size={13} /> Lixeira ({trashLoaded && !trashError ? trash.length : "—"})
          </button>
        </div>
      </div>

      {activeTab === "active" ? (
        <div className="space-y-3">
          {courses.length === 0 ? (
            <div className="empty-state text-sm text-muted-foreground">Nenhum curso ativo encontrado.</div>
          ) : (
            courses.map((course) => (
              <div key={course.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-border bg-muted/30">
                <div>
                  <h3 className="break-words font-bold text-foreground text-base">{course.title}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">Nível: <span className="font-semibold text-foreground">{course.level}</span> {course.category ? `• Categoria: ${course.category}` : ""}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPendingSoftDelete({ id: course.id, title: course.title })}
                    disabled={actionLoading === course.id}
                    className="h-9 gap-1.5 text-xs font-bold border-border text-primary hover:bg-primary/5 dark:hover:bg-primary/15 rounded-full"
                  >
                    {actionLoading === course.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Enviar para Lixeira
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Barra de Pesquisa e Filtros da Lixeira */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-muted/40 p-3 rounded-2xl border border-border">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
              <Input
                placeholder="Buscar na lixeira..." aria-label="Buscar na lixeira"
                value={trashSearch}
                onChange={(e) => setTrashSearch(e.target.value)}
                className="pl-9 text-xs rounded-xl bg-background border-border"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                aria-label="Filtrar lixeira por nível"
                value={trashLevelFilter}
                onChange={(e) => setTrashLevelFilter(e.target.value)}
                className="min-h-11 text-base rounded-xl border border-border bg-background px-3 py-2 text-foreground font-bold"
              >
                <option value="all">Todos os Níveis</option>
                <option value="A1">A1</option>
                <option value="A2">A2</option>
                <option value="B1">B1</option>
                <option value="B2">B2</option>
                <option value="C1">C1</option>
                <option value="C2">C2</option>
              </select>
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => setConfirmModal({ isOpen: true, type: "batch", permanent: false })}
                    className="h-9 bg-primary hover:bg-primary/90 text-white text-xs font-bold rounded-full gap-1"
                  >
                    <RotateCcw size={13} /> Restaurar ({selectedIds.length})
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmModal({ isOpen: true, type: "batch", permanent: true })}
                    className="h-9 border-primary bg-primary text-white hover:bg-primary/90 hover:text-white text-xs font-bold rounded-full gap-1"
                  >
                    <Trash2 size={13} /> Excluir ({selectedIds.length})
                  </Button>
                </div>
              )}
            </div>
          </div>

          {trashError && !loadingTrash ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 text-base font-semibold text-primary"><span className="break-words">{trashError}</span><button type="button" onClick={() => void loadTrash()} className="inline-flex min-h-11 items-center rounded-full bg-white px-4 font-bold">Tentar novamente</button></div>
          ) : loadingTrash ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10" role="status" aria-busy="true"><Loader2 className="animate-spin text-primary" size={24} aria-hidden="true" /><p className="text-base text-muted-foreground">Carregando lixeira…</p></div>
          ) : filteredTrash.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <AlertCircle size={32} className="mx-auto text-muted-foreground opacity-50" />
              <p className="text-sm text-muted-foreground">{trash.length === 0 ? "A lixeira está vazia." : "Nenhum curso da lixeira corresponde à busca ou ao nível selecionado."}</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-3 py-1 text-xs text-muted-foreground font-semibold">
                <button type="button" onClick={toggleSelectAll} aria-pressed={selectedIds.length === filteredTrash.length && filteredTrash.length > 0} className="inline-flex min-h-11 items-center gap-1.5 px-2 hover:text-foreground">
                  {selectedIds.length === filteredTrash.length ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} />}
                  Selecionar Todos ({filteredTrash.length})
                </button>
              </div>

              {filteredTrash.map((course) => {
                const isSelected = selectedIds.includes(course.id);
                return (
                  <div key={course.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border transition ${isSelected ? "border-brand-500 bg-primary/5 dark:bg-brand-950/20" : "border-dashed border-primary/25 dark:border-primary/30 bg-primary/5 dark:bg-brand-950/10"}`}>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => toggleSelectOne(course.id)} aria-pressed={isSelected} aria-label={`${isSelected ? "Desmarcar" : "Selecionar"} ${course.title}`} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center text-muted-foreground hover:text-foreground">
                        {isSelected ? <CheckSquare size={18} className="text-primary" /> : <Square size={18} />}
                      </button>
                      <div>
                        <h3 className="break-words font-bold text-foreground text-base line-through">{course.title}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">Nível: {course.level} {course.category ? `• ${course.category}` : ""}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRestoreSingle(course.id, course.title)}
                        disabled={actionLoading === course.id}
                        className="h-9 gap-1 text-xs font-bold rounded-full"
                      >
                        <RotateCcw size={13} /> Restaurar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmModal({ isOpen: true, type: "single", permanent: true, id: course.id, title: course.title })}
                        disabled={actionLoading === course.id}
                        className="h-9 border-primary bg-primary text-white hover:bg-primary/90 hover:text-white gap-1 text-xs font-bold rounded-full"
                      >
                        <Trash2 size={13} /> Excluir Permanentemente
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal de Confirmação de Segurança */}
      {confirmModal.isOpen && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmModal({ isOpen: false, type: "single", permanent: false }); }}>
          <div ref={confirmPanelRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="confirm-delete-course-title" aria-describedby="confirm-delete-course-description" className="modal-panel outline-none w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-2xl space-y-4 font-sans animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-primary">
              <AlertCircle size={28} />
              <h3 id="confirm-delete-course-title" className="text-lg font-black text-foreground">{confirmModal.permanent ? "Confirmação de Exclusão Permanente" : "Confirmar restauração"}</h3>
            </div>
            <p id="confirm-delete-course-description" className="text-base text-muted-foreground leading-relaxed">
              {confirmModal.type === "single" ? `Excluir definitivamente o curso "${confirmModal.title}"? Módulos e aulas dele somem junto e não dá para desfazer. Se houver matrícula, compra, cortesia ou certificado ligado a ele, a exclusão fica bloqueada e o curso continua na lixeira.` : confirmModal.permanent ? `Excluir definitivamente ${selectedIds.length === 1 ? "o curso selecionado" : `os ${selectedIds.length} cursos selecionados`}? Não dá para desfazer, e curso com matrícula, compra, cortesia ou certificado fica bloqueado e continua na lixeira.` : `Restaurar ${selectedIds.length === 1 ? "o curso selecionado" : `os ${selectedIds.length} cursos selecionados`} para a lista de cursos ativos? Quem está matriculado volta a ter acesso.`}
            </p>
            <div className="flex flex-col-reverse gap-3 pt-4 border-t border-border sm:flex-row sm:items-center sm:justify-end">
              <Button
                variant="outline"
                onClick={() => setConfirmModal({ isOpen: false, type: "single", permanent: false })}
                className="rounded-full text-xs font-bold"
              >
                Cancelar
              </Button>
              <Button
                variant="outline"
                onClick={() => void executeConfirmedAction()}
                className="rounded-full text-xs font-bold gap-1 border-primary bg-primary text-white hover:bg-primary/90 hover:text-white"
              >
                <Trash2 size={14} /> {confirmModal.permanent ? "Sim, Excluir Permanentemente" : "Sim, Restaurar"}</Button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog open={pendingSoftDelete !== null} title="Enviar curso para a lixeira?" description={pendingSoftDelete ? `${pendingSoftDelete.impactMessage ? `${pendingSoftDelete.impactMessage} ` : ""}O curso "${pendingSoftDelete.title}" sai do catálogo e quem está matriculado perde o acesso enquanto ele estiver na lixeira. Módulos, aulas e registros ficam guardados: dá para restaurar depois, e compra/certificado não são apagados por mover para a lixeira.` : ""} confirmLabel={pendingSoftDelete?.impactMessage ? "Mover mesmo assim" : "Enviar para a lixeira"} busyLabel="Enviando…" busy={pendingSoftDelete !== null && actionLoading === pendingSoftDelete.id} onCancel={() => setPendingSoftDelete(null)} onConfirm={() => { const target = pendingSoftDelete; if (!target) return; const confirmed = Boolean(target.impactMessage); setPendingSoftDelete(null); void handleSoftDelete(target.id, target.title, confirmed); }} />
    </div>
  );
}
