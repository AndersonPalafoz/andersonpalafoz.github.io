"use client";

import { isSuperadmin } from "@/lib/role-capabilities";
import { SuperadminOnlyNotice } from "@/components/superadmin-only-notice";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, KeyRound, ShieldCheck, CheckCircle2, UserCheck, BookOpen, Search, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useModalA11y } from "@/components/use-modal-a11y";
import { useAuth } from "@/lib/hooks/useAuth";
import { ConfirmDialog } from "@/components/confirm-dialog";

interface GrantRecord {
  id: number;
  userId: number;
  userName: string | null;
  userEmail: string | null;
  courseId: number | null;
  courseTitle: string | null;
  materialId: number | null;
  materialTitle: string | null;
  source: "cortesia" | "compra";
  reason: string;
  createdAt: string;
}

interface UserRecord {
  id: number;
  name: string | null;
  email: string | null;
}

interface CourseRecord {
  id: number;
  title: string;
  price: string | null;
  isFree: boolean;
}

interface MaterialRecord {
  id: number;
  title: string;
  isPublic: boolean;
}

interface ManualAccessMeta {
  grantsTotal: number;
  grantsShown: number;
  grantsLimit: number;
  eligibleStudentsTotal: number;
  coursesTotal: number;
  paidCoursesTotal: number;
  nonPublicMaterialsTotal: number;
  materialsShown: number;
  materialsLimit: number;
}

export default function AdminManualAccessPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [grants, setGrants] = useState<GrantRecord[]>([]);
  const [usersList, setUsersList] = useState<UserRecord[]>([]);
  const [coursesList, setCoursesList] = useState<CourseRecord[]>([]);
  const [materialsList, setMaterialsList] = useState<MaterialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [meta, setMeta] = useState<ManualAccessMeta | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [saving, setSaving] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [itemType, setItemType] = useState<"course" | "material">("course");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedMaterialId, setSelectedMaterialId] = useState("");
  const [reason, setReason] = useState("");

  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [historySearchQuery, setHistorySearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "course" | "material">("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest">("newest");

  const [successModalData, setSuccessModalData] = useState<{ userName: string; itemTitle: string; reason: string } | null>(null);
  const successModalRef = useModalA11y(successModalData !== null, () => setSuccessModalData(null));

  const loadData = async (studentQuery = "", quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      const query = studentQuery.trim() ? `?userQuery=${encodeURIComponent(studentQuery.trim())}` : "";
      const res = await fetch(`/api/admin/manual-access${query}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível carregar os dados de liberação.");
      setGrants(data.grants || []);
      setUsersList(data.users || []);
      setCoursesList(data.courses || []);
      setMaterialsList(data.materials || []);
      setMeta(data.meta || null);
      setLoadedOnce(true);
      setLoadError(null);
    } catch (error) {
      // Erro de carga NÃO é estado vazio: sem isto, uma falha da API
      // deixava a tela igualzinha a "não há nada para liberar".
      setLoadError(error instanceof Error ? error.message : "Falha ao carregar liberações de acesso.");
      toast.error(error instanceof Error ? error.message : "Falha ao carregar liberações de acesso.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user || !isSuperadmin({ email: user.email, role: user.role })) {
      return;
    }
  }, [authLoading, user]);

  // A busca de aluno é no servidor (só aluno aprovado), para ninguém sumir
  // de uma lista cortada. Debounce curto para não disparar a cada tecla.
  useEffect(() => {
    if (authLoading || !user || !isSuperadmin({ email: user.email, role: user.role })) return;
    const timer = window.setTimeout(() => {
      void loadData(userSearchQuery, true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [userSearchQuery, authLoading, user]);

  const filteredUsers = usersList;

  const filteredGrants = useMemo(() => {
    let list = [...grants];
    if (historySearchQuery.trim()) {
      const q = historySearchQuery.toLowerCase();
      list = list.filter((g) => (g.userName && g.userName.toLowerCase().includes(q)) || (g.userEmail && g.userEmail.toLowerCase().includes(q)) || g.reason.toLowerCase().includes(q));
    }
    if (typeFilter === "course") list = list.filter((g) => g.courseId != null);
    if (typeFilter === "material") list = list.filter((g) => g.materialId != null);

    list.sort((a, b) => {
      const tA = new Date(a.createdAt).getTime();
      const tB = new Date(b.createdAt).getTime();
      return sortBy === "newest" ? tB - tA : tA - tB;
    });

    return list;
  }, [grants, historySearchQuery, typeFilter, sortBy]);

  const [pendingRevoke, setPendingRevoke] = useState<GrantRecord | null>(null);
  const selectedItemId = itemType === "course" ? selectedCourseId : selectedMaterialId;
  const canSubmit = Boolean(selectedUserId && selectedItemId && reason.trim().length >= 3) && !loadError && !saving;
  const missingForSubmit = loadError
    ? "Recarregue os dados antes de liberar: as listas podem estar desatualizadas."
    : !selectedUserId
      ? "Falta selecionar o aluno aprovado."
      : !selectedItemId
        ? itemType === "course" ? "Falta selecionar o curso pago." : "Falta selecionar o material exclusivo."
        : reason.trim().length < 3
          ? "Falta a justificativa (mínimo de 3 caracteres)."
          : null;
  const handleRevoke = async (grant: GrantRecord) => {
    if (grant.source === "compra") return;
    try {
      setRevokingId(grant.id);
      const res = await fetch(`/api/admin/manual-access/${grant.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao revogar acesso.");
      toast.success(data.message || "Cortesia revogada.");
      await loadData(userSearchQuery, true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao revogar a cortesia.");
    } finally {
      setRevokingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error("Selecione um usuário.");
      return;
    }
    if (itemType === "course" && !selectedCourseId) {
      toast.error("Selecione um curso.");
      return;
    }
    if (itemType === "material" && !selectedMaterialId) {
      toast.error("Selecione um material.");
      return;
    }
    if (!reason.trim()) {
      toast.error("Informe uma justificativa.");
      return;
    }

    const targetUserObj = usersList.find((u) => String(u.id) === selectedUserId);
    const itemTitle = itemType === "course"
      ? coursesList.find((c) => String(c.id) === selectedCourseId)?.title || "Curso Pago"
      : materialsList.find((m) => String(m.id) === selectedMaterialId)?.title || "Material Exclusivo";

    try {
      setSaving(true);
      const res = await fetch("/api/admin/manual-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: Number(selectedUserId),
          courseId: itemType === "course" ? Number(selectedCourseId) : null,
          materialId: itemType === "material" ? Number(selectedMaterialId) : null,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao liberar acesso.");

      setSuccessModalData({
        userName: targetUserObj?.name || targetUserObj?.email || "Usuário",
        itemTitle,
        reason,
      });

      setSelectedUserId("");
      setSelectedCourseId("");
      setSelectedMaterialId("");
      setReason("");
      setUserSearchQuery("");
      await loadData(userSearchQuery, true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao registrar a cortesia.");
    } finally {
      setSaving(false);
    }
  };

  if (!authLoading && (!user || !isSuperadmin({ email: user.email, role: user.role }))) return <SuperadminOnlyNotice area="A liberação manual de acesso" />;
  if (authLoading || loading) {
    return <div className="site-shell flex min-h-screen items-center justify-center gap-3" role="status" aria-label="Carregando liberação de acesso"><Loader2 className="animate-spin text-primary" size={34} aria-hidden="true" /><p className="text-base font-semibold text-muted-foreground">Carregando liberações…</p></div>;
  }

  return (
    <div className="site-shell min-h-screen bg-background pb-16 text-foreground">
      <header className="border-b border-border bg-card">
        <div className="page-container py-8">
          <Link href="/admin" className="mb-4 inline-flex min-h-11 items-center gap-1 text-base font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={16} /> Painel administrativo</Link>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div><p className="section-kicker">Liberação manual</p><h1 className="mt-2 text-3xl font-black tracking-tight">Liberação manual de conteúdos pagos</h1><p className="mt-2 max-w-2xl text-base text-muted-foreground">Só eu, superadministrador, libero cortesia por aqui. A cortesia é permanente até eu revogar nesta tela. Compra paga não se revoga aqui.</p></div>
          </div>
        </div>
      </header>

      <div className="page-container grid gap-6 py-8 lg:grid-cols-[420px_1fr]">
        {loadError && (
          <div role="alert" className="rounded-lg border border-primary/30 bg-primary/5 p-5 text-base leading-relaxed lg:col-span-2">
            <p className="font-black">Não consegui carregar os dados de liberação.</p>
            <p className="mt-1 text-muted-foreground">{loadError} As listas abaixo podem estar vazias por causa dessa falha — não é confirmação de que não há aluno, curso ou cortesia.</p>
            <button type="button" onClick={() => void loadData(userSearchQuery)} className="mt-3 inline-flex min-h-11 items-center rounded-lg border-2 border-[#0B1F3A] px-4 text-base font-bold text-[#0B1F3A] dark:border-[#9DB8DD] dark:text-[#9DB8DD]">Tentar carregar de novo</button>
          </div>
        )}
        <section className="rounded-lg border border-border bg-card p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/5 text-primary"><KeyRound size={20} /></div><div><h2 className="font-black">Novo acesso liberado</h2><p className="text-base text-muted-foreground">Atribuição direta</p></div></div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="lib-busca-aluno" className="mb-1 block text-base font-bold text-muted-foreground">Buscar aluno aprovado por nome ou e-mail</label>
              <div className="relative mb-2">
                <Search className="absolute left-3 top-3 text-muted-foreground" size={15} />
                <Input id="lib-busca-aluno" type="search" value={userSearchQuery} onChange={(e) => setUserSearchQuery(e.target.value)} placeholder="Digite para buscar aluno aprovado..." className="pl-9 text-base" />
              </div>
              <select aria-label="Aluno aprovado selecionado" disabled={Boolean(loadError)} value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)} className="w-full h-11 rounded-lg border border-border bg-background px-3 text-base font-semibold" required>
                <option value="">{filteredUsers.length === 0 ? "Nenhum aluno aprovado encontrado..." : "Selecione o aluno na lista..."}</option>
                {filteredUsers.map((u) => <option key={u.id} value={u.id}>{u.name || "Sem nome"} ({u.email})</option>)}
              </select>
              {filteredUsers.length === 0 && !loadError && (
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">{userSearchQuery.trim()
                  ? "Nenhum aluno aprovado bate com essa busca. Só aparece aqui quem já tem conta aprovada como aluno — cadastro pendente, professor e administrador ficam fora."
                  : `Nenhum aluno elegível${meta ? ` (${meta.eligibleStudentsTotal} aluno(s) aprovado(s) no total)` : ""}. Cortesia é só para conta aprovada com papel de aluno; aprove o cadastro em Usuários antes.`}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={itemType === "course"} onClick={() => setItemType("course")} className={`rounded-lg py-2.5 text-base font-black border transition ${itemType === "course" ? "bg-primary border-primary text-white shadow-sm" : "border-border bg-background text-muted-foreground hover:bg-muted"}`}>Liberar Curso</button>
              <button type="button" aria-pressed={itemType === "material"} onClick={() => setItemType("material")} className={`rounded-lg py-2.5 text-base font-black border transition ${itemType === "material" ? "bg-primary border-primary text-white shadow-sm" : "border-border bg-background text-muted-foreground hover:bg-muted"}`}>Liberar Material</button>
            </div>

            {itemType === "course" ? (
              <div>
                <label htmlFor="lib-curso" className="mb-1 block text-base font-bold text-muted-foreground">Curso Pago</label>
                <select id="lib-curso" disabled={Boolean(loadError)} value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)} className="w-full h-11 rounded-lg border border-border bg-background px-3 text-base font-semibold" required>
                  <option value="">Selecione o curso...</option>
                  {coursesList.map((c) => <option key={c.id} value={c.id}>{c.title} {c.price ? `(R$ ${c.price})` : ""}</option>)}
                </select>
                {coursesList.length === 0 && !loadError && (
                  <p className="mt-2 text-base leading-relaxed text-muted-foreground">Nenhum curso pago para liberar{meta ? `: dos ${meta.coursesTotal} curso(s) fora da lixeira, ${meta.paidCoursesTotal} está(ão) como pago(s) com preço acima de zero` : ""}. Curso gratuito já é aberto para leitura e não precisa de cortesia. Para liberar um curso, ele precisa estar marcado como pago, com preço, em Cursos.</p>
                )}
              </div>
            ) : (
              <div>
                <label htmlFor="lib-material" className="mb-1 block text-base font-bold text-muted-foreground">Material Exclusivo</label>
                <select id="lib-material" disabled={Boolean(loadError)} value={selectedMaterialId} onChange={(e) => setSelectedMaterialId(e.target.value)} className="w-full h-11 rounded-lg border border-border bg-background px-3 text-base font-semibold" required>
                  <option value="">Selecione o material...</option>
                  {materialsList.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
                </select>
                {materialsList.length === 0 && !loadError && (
                  <p className="mt-2 text-base leading-relaxed text-muted-foreground">Nenhum material exclusivo para liberar{meta ? ` (${meta.nonPublicMaterialsTotal} material(is) não público(s) fora da lixeira)` : ""}. Material público já é aberto e não precisa de cortesia.</p>
                )}
                {meta && meta.nonPublicMaterialsTotal > meta.materialsShown && (
                  <p className="mt-2 text-base leading-relaxed text-muted-foreground">Mostrando {meta.materialsShown} de {meta.nonPublicMaterialsTotal} materiais não públicos (limite da lista).</p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="lib-justificativa" className="mb-1 block text-base font-bold text-muted-foreground">Justificativa / Motivo (Obrigatório para Auditoria)</label>
              <Input id="lib-justificativa" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="Ex: Cortesia institucional, bolsa de estudos..." required />
            </div>

            <div className="rounded-lg bg-muted/50 p-3 text-base leading-relaxed text-muted-foreground"><ShieldCheck className="mb-1 text-success-600" size={16} /> O acesso entra na hora na conta do aluno e vale até revogar. A operação fica registrada na auditoria.</div>
            {missingForSubmit && <p className="text-base leading-relaxed text-muted-foreground" role="status">{missingForSubmit}</p>}
            <Button type="submit" disabled={!canSubmit} className="w-full gap-2 bg-primary font-bold text-white hover:bg-[#8F0E15] disabled:opacity-50">{saving ? <Loader2 className="animate-spin" size={16} /> : <CheckCircle2 size={16} />} {saving ? "Liberando..." : "Liberar cortesia"}</Button>
          </form>
        </section>

        <section className="rounded-lg border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="font-black">Histórico de cortesias e compras</h2><p className="text-base text-muted-foreground">Cortesia pode revogar. Compra paga fica — reembolso é outro fluxo.</p></div>
            <span className="rounded-lg bg-primary/5 px-3 py-1 text-base font-black text-primary">{loadError && !loadedOnce ? "—" : `${filteredGrants.length} de ${grants.length}`}</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 text-muted-foreground" size={14} />
              <Input aria-label="Buscar no histórico de cortesias" type="search" value={historySearchQuery} onChange={(e) => setHistorySearchQuery(e.target.value)} placeholder="Buscar no histórico..." className="pl-8 text-base h-11" />
            </div>
            <div>
              <select aria-label="Filtrar histórico por tipo" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="w-full h-11 rounded-lg border border-border bg-background px-3 text-base font-semibold">
                <option value="all">Todos os tipos</option>
                <option value="course">Apenas Cursos</option>
                <option value="material">Apenas Materiais</option>
              </select>
            </div>
            <div>
              <select aria-label="Ordenar histórico" value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="w-full h-11 rounded-lg border border-border bg-background px-3 text-base font-semibold">
                <option value="newest">Mais recentes primeiro</option>
                <option value="oldest">Mais antigos primeiro</option>
              </select>
            </div>
          </div>

          {meta && meta.grantsTotal > meta.grantsShown && (
            <p className="text-base leading-relaxed text-muted-foreground">Mostrando as {meta.grantsShown} liberações mais recentes de {meta.grantsTotal}. Cortesia mais antiga que isso não aparece aqui para revogar.</p>
          )}
          {filteredGrants.length === 0 ? (
            <div className="empty-state p-12 text-base leading-relaxed">
              {loadError
                ? "Histórico não carregou — veja o aviso acima e tente de novo."
                : grants.length === 0
                  ? "Nenhuma cortesia nem compra registrada ainda. Quando você liberar um acesso no formulário ao lado, ele aparece aqui e pode ser revogado nesta tela."
                  : "Nenhum registro encontrado com os filtros atuais. Limpe a busca ou troque o tipo para ver o histórico inteiro."}
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              {filteredGrants.map((g) => (
                  <article key={g.id} className="flex flex-col gap-3 rounded-lg border border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <UserCheck size={15} className="text-primary" />
                        <span className="min-w-0 break-all text-base font-black text-foreground">{g.userName || "Usuário"} ({g.userEmail})</span>
                        <span className="rounded-md bg-primary/10 dark:bg-brand-950/60 px-2 py-0.5 text-base font-black text-primary dark:text-brand-300">{g.courseId ? "Curso" : "Material"}</span>
                        <span className="rounded-md bg-muted px-2 py-0.5 text-base font-black text-foreground">{g.source === "compra" ? "Compra paga" : "Cortesia"}</span>
                      </div>
                      <p className="flex items-center gap-1.5 break-words text-base text-muted-foreground"><BookOpen size={13} /> {g.courseId ? (g.courseTitle || "Curso") : (g.materialTitle || "Material")}</p>
                      <p className="text-base font-medium text-muted-foreground dark:text-muted-foreground italic">&quot;{g.reason}&quot;</p>
                      <p className="text-base text-muted-foreground">Registrado em: {new Date(g.createdAt).toLocaleString("pt-BR")}</p>
                    </div>
                    {g.source === "compra" ? (
                      <span className="shrink-0 text-base font-semibold text-muted-foreground">Compra não se revoga aqui</span>
                    ) : (
                      <Button variant="destructive" onClick={() => setPendingRevoke(g)} disabled={revokingId === g.id} className="min-h-11 w-full shrink-0 gap-1.5 text-base font-bold sm:w-auto">
                        {revokingId === g.id ? <Loader2 className="animate-spin" size={16} /> : null}
                        Revogar cortesia
                      </Button>
                    )}
                  </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {successModalData && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSuccessModalData(null); }}>
          <div ref={successModalRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="liberacao-sucesso-title" className="modal-panel w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg space-y-4 animate-in fade-in zoom-in-95 duration-200 outline-none">
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-success-50 text-success-600"><Sparkles size={24} /></div>
              <button type="button" onClick={() => setSuccessModalData(null)} aria-label="Fechar confirmação de liberação" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-muted"><X size={18} aria-hidden="true" /></button>
            </div>
            <div>
              <h3 id="liberacao-sucesso-title" className="text-xl font-black">Acesso Liberado com Sucesso!</h3>
              <p className="mt-1 text-base text-muted-foreground">O conteúdo entrou na conta do aluno e vale até você revogar.</p>
            </div>
            <div className="space-y-2 break-words rounded-lg bg-muted/50 p-4 text-base">
              <p><strong className="text-foreground">Aluno:</strong> {successModalData.userName}</p>
              <p><strong className="text-foreground">Conteúdo:</strong> {successModalData.itemTitle}</p>
              <p><strong className="text-foreground">Justificativa:</strong> {successModalData.reason}</p>
            </div>
            <Button onClick={() => setSuccessModalData(null)} className="w-full bg-primary font-bold text-white hover:bg-[#8F0E15]">Entendido</Button>
          </div>
        </div>
      )}
      <ConfirmDialog open={pendingRevoke !== null} title="Revogar cortesia?" description={pendingRevoke ? `Revogar a cortesia de ${pendingRevoke.userName || pendingRevoke.userEmail || "este aluno"}? Se nenhuma compra ou turma sustentar o acesso, a matrícula da cortesia é cancelada e o acesso sai na hora.` : ""} confirmLabel="Revogar cortesia" busyLabel="Revogando…" busy={pendingRevoke !== null && revokingId === pendingRevoke.id} onCancel={() => setPendingRevoke(null)} onConfirm={() => { const grant = pendingRevoke; setPendingRevoke(null); if (grant) void handleRevoke(grant); }} />
    </div>
  );
}
