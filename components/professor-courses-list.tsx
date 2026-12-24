"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { MoreVertical, Edit2, Trash2, Eye, BookOpen, Loader2, AlertCircle, Search, Download, FileText, Check, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useModalA11y } from "@/components/use-modal-a11y";
import { useAuth } from "@/lib/hooks/useAuth";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { escapeCsvCell } from "@/lib/csv";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface Course {
  id: number;
  title: string;
  level: string;
  category?: string | null;
  modules?: number;
  isFree?: boolean;
  price?: number;
  status?: string | null;
}

export function ProfessorCoursesList({ initialCourses }: { initialCourses: Course[] }) {
  const { canAccessAdmin } = useAuth();
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [visibleCount, setVisibleCount] = useState(4);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [statusDropdownId, setStatusDropdownId] = useState<number | null>(null);
  const [animatingId, setAnimatingId] = useState<number | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ isOpen: boolean; id?: number; title?: string }>({
    isOpen: false,
  });
  const deletePanelRef = useModalA11y(deleteModal.isOpen, () => setDeleteModal({ isOpen: false }));
  const [pendingSoftDelete, setPendingSoftDelete] = useState<{ id: number; title: string; impactMessage?: string } | null>(null);

  useEffect(() => {
    if (openMenuId === null && statusDropdownId === null) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpenMenuId(null); setStatusDropdownId(null); } };
    const onClick = (event: MouseEvent) => { if (!(event.target as HTMLElement).closest("[data-course-menu]")) { setOpenMenuId(null); setStatusDropdownId(null); } };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, [openMenuId, statusDropdownId]);
  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      const term = searchTerm.toLowerCase();
      const matchesSearch = !term || c.title.toLowerCase().includes(term) || c.level.toLowerCase().includes(term) || (c.category && c.category.toLowerCase().includes(term));
      
      const currentStatus = c.status || ((c.modules || 0) > 0 ? "Ativo & Pronto" : "Em Breve");
      const matchesStatus = statusFilter === "all" || currentStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [courses, searchTerm, statusFilter]);

  const paginatedCourses = useMemo(() => {
    return filteredCourses.slice(0, visibleCount);
  }, [filteredCourses, visibleCount]);

  const handleStatusChange = async (courseId: number, newStatus: string) => {
    try {
      setActionLoading(courseId);
      const res = await fetch("/api/admin/courses", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: courseId, status: newStatus }),
      });
      if (!res.ok) throw new Error("Falha ao atualizar status do curso.");
      
      setCourses((prev) =>
        prev.map((c) => (c.id === courseId ? { ...c, status: newStatus } : c))
      );
      setStatusDropdownId(null);
      setAnimatingId(courseId);
      setTimeout(() => setAnimatingId(null), 1000);

      toast.success(`Status alterado para "${newStatus}" com sucesso!`, {
        description: "A alteração foi salva permanentemente no banco de dados.",
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao atualizar status.");
    } finally {
      setActionLoading(null);
    }
  };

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
        throw new Error(data?.error || "Falha ao mover para a lixeira.");
      }
      
      const removedCourse = courses.find((c) => c.id === id);
      setCourses((prev) => prev.filter((c) => c.id !== id));
      setOpenMenuId(null);

      toast.success(`Curso "${title}" enviado para a lixeira.`, {
        action: {
          label: "Desfazer",
          onClick: async () => {
            try {
              const restoreRes = await fetch(`/api/admin/courses?id=${id}&restore=true`, { method: "DELETE" });
              if (!restoreRes.ok) throw new Error("Falha ao desfazer ação.");
              if (removedCourse) {
                setCourses((prev) => [removedCourse, ...prev]);
              }
              toast.success(`Curso "${title}" restaurado com sucesso!`);
            } catch {
              toast.error("Erro ao desfazer ação.");
            }
          },
        },
        duration: 6000,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao mover curso para lixeira.");
    } finally {
      setActionLoading(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteModal.id) return;
    const { id, title } = deleteModal;
    setDeleteModal({ isOpen: false });
    try {
      setActionLoading(id);
      const res = await fetch(`/api/admin/courses?id=${id}&permanent=true`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Falha ao excluir permanentemente o curso.");
      }
      setCourses((prev) => prev.filter((c) => c.id !== id));
      toast.success(`Curso "${title}" excluído permanentemente do sistema.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao excluir permanentemente.");
    } finally {
      setActionLoading(null);
    }
  };

  const exportCSV = () => {
    const headers = ["ID", "Titulo", "Nivel", "Categoria", "Modulos", "Status"];
    const rows = filteredCourses.map((c) => [
      c.id,
      c.title,
      c.level,
      c.category || "Geral",
      c.modules || 0,
      c.status || ((c.modules || 0) > 0 ? "Ativo & Pronto" : "Em Breve"),
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.map(escapeCsvCell).join(","), ...rows.map((e) => e.map(escapeCsvCell).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `relatorio_cursos_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Relatório CSV de cursos exportado com sucesso!");
  };

  const exportPDF = () => {
    const esc = (value: unknown) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Permita pop-ups no navegador para gerar o PDF.");
      return;
    }

    const currentDate = new Date().toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Relatório de Cursos - Anderson Palafoz</title>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #1e293b; background: #fff; }
            .header { display: flex; align-items: center; justify-content: space-between; border-bottom: 3px solid #dc2626; padding-bottom: 20px; margin-bottom: 25px; }
            .brand { display: flex; align-items: center; gap: 15px; }
            .logo-badge { width: 48px; height: 48px; object-fit: contain; }
            .title-group h1 { font-size: 20px; font-weight: 900; color: #0f172a; margin: 0; }
            .title-group p { font-size: 16px; color: #64748b; margin: 3px 0 0 0; }
            .meta { text-align: right; font-size: 16px; color: #475569; font-weight: 600; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th, td { border: 1px solid #e2e8f0; padding: 12px; text-align: left; font-size: 16px; }
            th { background-color: #f8fafc; color: #0f172a; font-weight: 700; text-transform: uppercase; font-size: 16px; letter-spacing: 0.05em; }
            tr:nth-child(even) { background-color: #f8fafc; }
            .footer { margin-top: 30px; text-align: center; font-size: 16px; color: #94a3b8; border-top: 1px solid #e2e8f0; pt: 15px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="brand">
              <img class="logo-badge" src="${BRAND_ASSETS.iconBlue}" alt="Anderson Palafoz — Professor de Inglês" />
              <div class="title-group">
                <h1>Anderson Palafoz</h1>
                <p>Relatório do catálogo de cursos</p>
              </div>
            </div>
            <div class="meta">
              <div>Data: ${currentDate}</div>
              <div style="margin-top: 4px; color: #dc2626;">Total Registrado: ${filteredCourses.length} cursos</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th scope="col">ID</th>
                <th scope="col">Título do Curso</th>
                <th scope="col">Nível</th>
                <th scope="col">Categoria</th>
                <th scope="col">Módulos</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              ${filteredCourses.map(c => `
                <tr>
                  <td><b>#${c.id}</b></td>
                  <td><b>${esc(c.title)}</b></td>
                  <td>${esc(c.level)}</td>
                  <td>${esc(c.category || "Geral")}</td>
                  <td>${c.modules ?? 0}</td>
                  <td><b>${esc(c.status || ((c.modules || 0) > 0 ? "Ativo &amp; Pronto" : "Em Breve"))}</b></td>
                </tr>
              `).join("")}
            </tbody>
          </table>

          <div class="footer">
            Documento gerado eletronicamente pela Plataforma Anderson Palafoz • Ensino de Inglês e Pesquisa Acadêmica
          </div>
          <script>
            window.onload = function() { window.print(); };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    toast.success("Janela de impressão em PDF gerada com a logo e a data atual.");
  };

  return (
    <div className="surface-card space-y-6 p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-foreground flex items-center gap-2">
            Cursos <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-primary/10 dark:bg-brand-950/60 text-primary dark:text-brand-300">({filteredCourses.length})</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">Gerenciamento, pesquisa e exportação do catálogo acadêmico.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            disabled={filteredCourses.length === 0}
            title={filteredCourses.length === 0 ? "Nada para exportar com os filtros atuais" : undefined}
            onClick={exportCSV}
            className="rounded-lg text-xs font-bold gap-1.5 border-border hover:bg-muted"
          >
            <Download size={13} /> CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={filteredCourses.length === 0}
            title={filteredCourses.length === 0 ? "Nada para exportar com os filtros atuais" : undefined}
            onClick={exportPDF}
            className="rounded-lg text-xs font-bold gap-1.5 border-border hover:bg-muted"
          >
            <FileText size={13} /> PDF com Logotipo
          </Button>
          <Link href="/professor/cursos" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-base font-bold text-primary hover:bg-primary/5">
            Novo curso
          </Link>
        </div>
      </div>

      {/* Barra de Pesquisa e Filtros Rápidos por Status */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setVisibleCount(4); }}
            placeholder="Pesquisar curso por nome, nível (A1-C2) ou categoria..." aria-label="Pesquisar curso por nome, nível ou categoria"
            className="w-full rounded-2xl border border-border bg-muted/30 pl-10 pr-4 py-3 text-xs sm:text-sm font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary transition"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap pt-1">
          <span className="text-xs font-bold text-muted-foreground flex items-center gap-1 mr-1">
            <Filter size={12} /> Filtro Rápido:
          </span>
          {[
            { label: "Todos", value: "all" },
            { label: "Ativo & Pronto", value: "Ativo & Pronto" },
            { label: "Em Breve", value: "Em Breve" },
            { label: "Lotado", value: "Lotado" },
          ].map((tab) => (
            <button key={tab.value} type="button" aria-pressed={statusFilter === tab.value} onClick={() => { setStatusFilter(tab.value); setVisibleCount(4); }}
              className={`inline-flex min-h-11 items-center px-3 py-1.5 rounded-full text-base font-bold transition ${statusFilter === tab.value ? "bg-primary text-white shadow-sm" : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filteredCourses.length === 0 ? (
          <div className="empty-state"><p className="text-base text-muted-foreground">Nenhum curso encontrado para a busca ou filtro selecionado.</p>{courses.length > 0 && <button type="button" onClick={() => { setSearchTerm(""); setStatusFilter("all"); setVisibleCount(4); }} className="mt-4 inline-flex min-h-11 items-center rounded-full border border-border px-4 text-base font-bold hover:bg-muted">Limpar busca e filtro</button>}</div>
        ) : (
          paginatedCourses.map((course) => {
            const isMenuOpen = openMenuId === course.id;
            const isStatusDropdownOpen = statusDropdownId === course.id;
            const isRecentlyUpdated = animatingId === course.id;
            
            const currentStatus = course.status || ((course.modules || 0) > 0 ? "Ativo & Pronto" : "Em Breve");
            const statusBadgeClass =
              currentStatus === "Ativo & Pronto"
                ? "bg-success-100 dark:bg-success-950/60 text-success-700 dark:text-success-300 border border-success-200 dark:border-success-800 hover:bg-success-200"
                : currentStatus === "Lotado"
                ? "bg-brand-50 dark:bg-stone-900/40 text-brand-700 dark:text-brand-200 border border-brand-100 dark:border-stone-800 hover:bg-brand-100"
                : "bg-warn-100 dark:bg-warn-950/60 text-warn-700 dark:text-warn-300 border border-warn-200 dark:border-warn-800 hover:bg-warn-200";

            return (
              <div
                key={course.id}
                className={`relative rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${isRecentlyUpdated ? "border-success-500 bg-success-50/50 dark:bg-success-950/20 ring-2 ring-success-500/30 scale-[1.01]" : "border-border/70 bg-muted/40 hover:border-primary/25"}`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="break-words font-bold text-foreground text-base">{course.title}</h3>
                    
                    {/* Tag de Status Interativa com Animação */}
                    <div className="relative" data-course-menu>
                      <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={isStatusDropdownOpen}
                        aria-label={`Status de ${course.title}: ${currentStatus}. Alterar status`}
                        onClick={() => {
                          setStatusDropdownId(isStatusDropdownOpen ? null : course.id);
                          setOpenMenuId(null);
                        }}
                        className={`inline-flex min-h-11 items-center text-base font-extrabold px-3 py-1 rounded-full cursor-pointer transition gap-1 shadow-xs ${statusBadgeClass}`}
                        title="Clique para alterar o status do curso"
                      >
                        {actionLoading === course.id ? <Loader2 size={10} className="animate-spin" /> : null}
                        {currentStatus} ▾
                      </button>

                      {isStatusDropdownOpen && (
                        <div role="menu" aria-label={`Alterar status de ${course.title}`} className="absolute left-0 top-full mt-1 z-30 w-56 max-w-[80vw] rounded-2xl border border-border bg-card p-2 shadow-xl space-y-1 animate-in fade-in zoom-in-95 font-sans">
                          <p className="text-[10px] font-bold text-muted-foreground px-2 py-1 uppercase tracking-wider">Alterar Status</p>
                          {["Ativo & Pronto", "Em Breve", "Lotado"].map((st) => (
                            <button
                              key={st}
                              onClick={() => void handleStatusChange(course.id, st)}
                              role="menuitemradio" aria-checked={currentStatus === st} className={`flex min-h-11 items-center justify-between w-full px-3 py-1.5 text-base font-bold rounded-full transition text-left ${currentStatus === st ? "bg-primary/5 dark:bg-brand-950/50 text-primary dark:text-brand-300" : "text-foreground hover:bg-muted"}`}
                            >
                              {st}
                              {currentStatus === st && <Check size={12} className="text-primary" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="break-words text-base text-muted-foreground">
                    Nível <span className="font-extrabold text-foreground">{course.level}</span> {course.category ? `• ${course.category}` : ""} {course.modules !== undefined ? `• ${course.modules} módulos` : ""}
                  </p>
                </div>
                
                <div className="flex items-center gap-2">
                  <Link
                    href={`/cursos/${course.id}`}
                    className="inline-flex min-h-11 items-center gap-1 text-base font-bold px-3.5 py-2 rounded-full bg-primary text-white hover:bg-primary/90 transition shadow-sm"
                  >
                    <Eye size={13} /> Ver
                  </Link>

                  {/* Menu de Ações Rápidas */}
                  <div className="relative" data-course-menu>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      onClick={() => {
                        setOpenMenuId(isMenuOpen ? null : course.id);
                        setStatusDropdownId(null);
                      }}
                      className="min-h-11 min-w-11 p-0 rounded-full border-border hover:bg-muted"
                      aria-label={`Ações rápidas de ${course.title}`}
                    >
                      <MoreVertical size={16} />
                    </Button>

                    {isMenuOpen && (
                      <div role="menu" aria-label={`Ações de ${course.title}`} className="absolute right-0 top-full mt-1 z-20 w-64 max-w-[80vw] rounded-2xl border border-border bg-card p-2 shadow-xl space-y-1 animate-in fade-in zoom-in-95">
                        <Link
                          href={`/professor/cursos/${course.id}/trilha`}
                          role="menuitem" className="flex min-h-11 items-center gap-2 w-full px-3 py-2 text-base font-bold text-foreground hover:bg-muted rounded-full transition text-left"
                        >
                          <BookOpen size={13} className="text-brand-600" /> Trilha aula a aula
                        </Link>
                        <button
                          type="button"
                          onClick={() => { setOpenMenuId(null); setStatusDropdownId(course.id); }}
                          role="menuitem" className="flex min-h-11 items-center gap-2 w-full px-3 py-2 text-base font-bold text-foreground hover:bg-muted rounded-full transition text-left"
                        >
                          <Edit2 size={13} className="text-brand-600" /> Alterar status do curso
                        </button>
                        <button
                          onClick={() => { setOpenMenuId(null); setPendingSoftDelete({ id: course.id, title: course.title }); }}
                          disabled={actionLoading === course.id}
                          role="menuitem" className="flex min-h-11 items-center gap-2 w-full px-3 py-2 text-base font-bold text-warn-700 dark:text-warn-300 hover:bg-warn-50 dark:hover:bg-warn-950/40 rounded-full transition text-left"
                        >
                          {actionLoading === course.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />} Enviar para Lixeira
                        </button>
                        {canAccessAdmin && <button
                          onClick={() => {
                            setOpenMenuId(null);
                            setDeleteModal({ isOpen: true, id: course.id, title: course.title });
                          }}
                          disabled={actionLoading === course.id}
                          role="menuitem" className="flex min-h-11 items-center gap-2 w-full px-3 py-2 text-base font-bold text-primary hover:bg-primary/5 dark:hover:bg-primary/15 rounded-full transition text-left border-t border-border mt-1 pt-2"
                        >
                          <Trash2 size={13} /> Excluir Definitivamente
                        </button>}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {visibleCount < filteredCourses.length && (
          <div className="pt-2 text-center">
            <Button
              variant="outline"
              onClick={() => setVisibleCount((prev) => prev + 4)}
              className="rounded-full text-xs font-bold border-border hover:bg-muted w-full sm:w-auto"
            >
              Carregar Mais Cursos ({filteredCourses.length - visibleCount} restantes)
            </Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingSoftDelete !== null}
        title="Enviar curso para a lixeira?"
        description={pendingSoftDelete ? `${pendingSoftDelete.impactMessage ? `${pendingSoftDelete.impactMessage} ` : ""}O curso "${pendingSoftDelete.title}" sai do catálogo e quem está matriculado perde o acesso enquanto ele estiver na lixeira. Módulos, aulas e registros ficam guardados: dá para restaurar depois, e compra/certificado não são apagados por mover para a lixeira.` : ""}
        confirmLabel={pendingSoftDelete?.impactMessage ? "Mover mesmo assim" : "Enviar para a lixeira"}
        busyLabel="Enviando…"
        busy={pendingSoftDelete !== null && actionLoading === pendingSoftDelete.id}
        onCancel={() => setPendingSoftDelete(null)}
        onConfirm={() => { const target = pendingSoftDelete; if (!target) return; const confirmed = Boolean(target.impactMessage); setPendingSoftDelete(null); void handleSoftDelete(target.id, target.title, confirmed); }}
      />

      {/* Modal de Confirmação de Exclusão Definitiva */}
      {deleteModal.isOpen && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteModal({ isOpen: false }); }}>
          <div ref={deletePanelRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="delete-course-title" aria-describedby="delete-course-description" className="modal-panel outline-none w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-2xl space-y-4 font-sans animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-primary">
              <AlertCircle size={28} />
              <h3 id="delete-course-title" className="text-lg font-black text-foreground">Exclusão Definitiva de Curso</h3>
            </div>
            <p id="delete-course-description" className="text-base text-muted-foreground leading-relaxed">
              Excluir definitivamente o curso <strong className="break-words text-foreground">&quot;{deleteModal.title}&quot;</strong>? Módulos e aulas dele somem junto e não dá para desfazer. Se houver matrícula, compra, cortesia ou certificado ligado ao curso, a exclusão definitiva fica bloqueada — nesse caso, use a lixeira, que é reversível.
            </p>
            <div className="flex flex-col-reverse gap-3 pt-4 border-t border-border sm:flex-row sm:items-center sm:justify-end">
              <Button
                variant="outline"
                onClick={() => setDeleteModal({ isOpen: false })}
                className="rounded-full text-xs font-bold"
              >
                Cancelar
              </Button>
              <Button
                variant="default"
                onClick={() => void handlePermanentDelete()}
                className="rounded-full text-xs font-bold bg-primary hover:bg-primary/90 text-white gap-1"
              >
                <Trash2 size={14} /> Sim, Excluir Definitivamente
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
