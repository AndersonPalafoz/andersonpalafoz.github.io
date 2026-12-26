"use client";

import { isSuperadmin as isSuperadminAccount, isTeacherOrAdminRole } from "@/lib/role-capabilities";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Clock3,
  Download,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { personOptionLabel } from "@/lib/person-label";
import { toast } from "sonner";
import { useAuth } from "@/lib/hooks/useAuth";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { AdminTeacherInvites } from "@/components/admin-teacher-invites";

type Role = "user" | "professor" | "admin" | "super_admin";
type ApprovalStatus = "pending" | "approved" | "rejected";
type StatusFilter = "all" | ApprovalStatus | "deleted";

interface User {
  id: number;
  name: string | null;
  socialName: string | null;
  email: string | null;
  role: Role;
  approvalStatus: ApprovalStatus;
  teacherId: number | null;
  deletedAt: string | null;
  phone: string | null;
  location: string | null;
  bio: string | null;
  loginMethod: string | null;
  emailVerified?: boolean;
  createdAt: string;
  updatedAt: string;
  lastSignedIn: string;
  offerCount?: number;
}


const statusLabels: Record<ApprovalStatus, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Recusado",
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("pt-BR");
}

function isManualExternalUser(user: User) {
  return user.loginMethod === "manual_external" || Boolean(user.email?.toLowerCase().endsWith("@external.placeholder"));
}

function statusClasses(status: ApprovalStatus, deletedAt: string | null) {
  if (deletedAt) return "bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground";
  if (status === "approved") return "bg-success-100 dark:bg-success-950/40 text-success-700 dark:text-success-300";
  if (status === "rejected") return "bg-primary/10 dark:bg-primary/15 text-primary dark:text-brand-300";
  return "bg-warn-100 dark:bg-warn-950/40 text-warn-700 dark:text-warn-300";
}

export default function UsuariosPage() {
  const { isSuperadmin } = useAuth();
  const [users, setUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | Role>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [formData, setFormData] = useState<{ email: string; name: string; role: Role }>({
    email: "",
    name: "",
    role: "user",
  });
  const [creating, setCreating] = useState(false);
  const [pendingUnverified, setPendingUnverified] = useState<{ userId: number; payload: Record<string, unknown>; successMessage: string } | null>(null);

  const fetchUsers = useCallback(async (signal?: AbortSignal) => {
    try {
      if (signal?.aborted) return;
      setLoading(true);
      const response = await fetch("/api/admin/users", { cache: "no-store", signal });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Falha ao carregar usuários.");
      if (!Array.isArray(data.users)) throw new Error("A resposta de pessoas veio incompleta. Tente novamente.");
      if (!signal?.aborted) {
        setUsers(data.users);
        setError(null);
      }
    } catch (err) {
      if (!signal?.aborted) {
        const message = err instanceof Error ? err.message : "Não foi possível carregar os usuários.";
        setError(message);
        toast.error("Não foi possível carregar os usuários.", { description: message });
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void fetchUsers(controller.signal); }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [fetchUsers]);

  const teachers = useMemo(() => users.filter((u) => isTeacherOrAdminRole(u.role) && !u.deletedAt && u.approvalStatus === "approved"), [users]);

  const updateUser = async (userId: number, payload: Record<string, unknown>, successMessage: string) => {
    try {
      setBusyId(userId);
      setFeedback(null);
      const response = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...payload }),
      });
      const data = await response.json();
      if (!response.ok && data.code === "email_unverified" && payload.confirmUnverifiedEmail !== true) {
        setPendingUnverified({ userId, payload, successMessage });
        return;
      }
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar o usuário.");
      setUsers((current) => current.map((user) => (user.id === userId ? data.user : user)));
      setFeedback(successMessage);
      toast.success(successMessage);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível atualizar o usuário.";
      setError(message);
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formData.email || !formData.name) {
      setError("Informe nome e email para criar a conta.");
      return;
    }

    try {
      setCreating(true);
      setError(null);
      const response = await fetch("/api/admin/users/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível criar o usuário.");
      setFormData({ email: "", name: "", role: "user" });
      setShowCreateForm(false);
      setFeedback("Usuário criado com acesso aprovado e progresso inicial zerado.");
      toast.success("Usuário criado com acesso aprovado.");
      await fetchUsers();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível criar o usuário.";
      setError(message);
      toast.error(message);
    } finally {
      setCreating(false);
    }
  };

  // Troca de papel nunca é um clique só: o select abre confirmação com
  // de/para e consequência; cancelar mantém o papel atual (select é
  // controlado por user.role, então nada muda na tela até confirmar).
  const [pendingRole, setPendingRole] = useState<{ user: User; role: Role } | null>(null);
  const roleLabels: Record<Role, string> = { user: "Aluno", professor: "Professor", admin: "Administrador", super_admin: "Superadministrador" };
  const [pendingDelete, setPendingDelete] = useState<User | null>(null);
  const [pendingPermanentDelete, setPendingPermanentDelete] = useState<User | null>(null);
  const handleDelete = async (user: User) => {
    if (isSuperadminAccount({ email: user.email, role: user.role })) return;
    try {
      setBusyId(user.id);
      setFeedback(null);
      const response = await fetch(`/api/admin/users?id=${user.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível excluir o usuário.");
      setUsers((current) => current.map((item) => (item.id === user.id ? data.user : item)));
      const label = user.role === "professor" ? "Professor" : "Usuário";
      setFeedback(`${label} excluído logicamente. O histórico foi preservado.`);
      toast.success(`${label} excluído logicamente. O histórico foi preservado.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível excluir o usuário.";
      setError(message);
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (user: User) => {
    await updateUser(user.id, { action: "restore" }, "Usuário recuperado com sucesso.");
  };

  const handlePermanentDelete = async (user: User) => {
    if (isSuperadminAccount({ email: user.email, role: user.role })) return;


    try {
      setBusyId(user.id);
      setFeedback(null);
      const response = await fetch(`/api/admin/users?id=${user.id}&permanent=true`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível excluir o usuário definitivamente.");
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setFeedback("Usuário excluído definitivamente.");
      toast.success("Usuário excluído definitivamente.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível excluir o usuário definitivamente.";
      setError(message);
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const rawQuery = query.trim().toLowerCase();
    return users.filter((user) => {
      // Sem busca por CPF: a API não envia CPF para esta tela (privacidade).
      const matchesQuery = !rawQuery || [user.name, user.socialName, user.email, user.phone]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(rawQuery));
      const matchesRole = roleFilter === "all" || user.role === roleFilter;
      const matchesStatus = statusFilter === "all"
        || (statusFilter === "deleted" ? Boolean(user.deletedAt) : !user.deletedAt && user.approvalStatus === statusFilter);
      return matchesQuery && matchesRole && matchesStatus;
    });
  }, [query, roleFilter, statusFilter, users]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, safePage, pageSize]);

  const pendingCount = users.filter((user) => !user.deletedAt && user.approvalStatus === "pending").length;
  const approvedCount = users.filter((user) => !user.deletedAt && user.approvalStatus === "approved").length;
  const deletedCount = users.filter((user) => Boolean(user.deletedAt)).length;

  return (
    <div className="min-h-screen bg-muted/60 dark:bg-card/60">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="section-kicker">{isSuperadmin ? "Superadministração" : "Administração acadêmica"}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground dark:text-foreground sm:text-4xl">Usuários e aprovações</h1>
            <p className="mt-2 max-w-2xl text-muted-foreground dark:text-muted-foreground">Aprove cadastros e vincule alunos a professores. Promoções e exclusões definitivas só eu (superadmin) faço — o histórico fica guardado.</p>
          </div>
          <Button onClick={() => setShowCreateForm((current) => !current)} className="bg-primary text-white hover:bg-[#8F0E15]">
            <Plus size={17} className="mr-2" />
            Criar usuário
          </Button>
        </div>

        {feedback && <div role="status" className="mb-5 rounded-lg border border-success-200 bg-success-50 px-4 py-3 text-sm font-medium text-success-800 dark:border-success-900/50 dark:bg-success-950/30 dark:text-success-200">{feedback}</div>}
        {error && <div role="alert" className="mb-5 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-brand-800 dark:bg-primary/15 dark:text-brand-300">{error}</div>}

        {showCreateForm && (
          <form onSubmit={handleCreateUser} className="mb-8 rounded-lg border border-border dark:border-border bg-white dark:bg-card p-6 shadow-sm">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-foreground dark:text-foreground">Criar conta administrativamente</h2>
                <p className="mt-1 text-sm text-muted-foreground dark:text-muted-foreground">Contas criadas por você entram aprovadas; alunos começam com 0% de progresso. Professor entra por convite, logo abaixo.</p>
              </div>
              <button type="button" onClick={() => setShowCreateForm(false)} className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Fechar formulário">
                <X size={18} />
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <label className="text-sm font-medium text-foreground dark:text-muted-foreground">Nome<input required value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} className="mt-2 h-12 w-full rounded-lg border border-border dark:border-border px-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
              <label className="text-sm font-medium text-foreground dark:text-muted-foreground">E-mail<input required type="email" value={formData.email} onChange={(event) => setFormData({ ...formData, email: event.target.value })} className="mt-2 h-12 w-full rounded-lg border border-border dark:border-border px-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
              <label className="text-sm font-medium text-foreground dark:text-muted-foreground">Papel<select value={formData.role} onChange={(event) => setFormData({ ...formData, role: event.target.value as Role })} className="mt-2 h-12 w-full rounded-lg border border-border dark:border-border bg-white dark:bg-card px-3 font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="user">Aluno</option>{isSuperadmin && <option value="admin">Administrador</option>}</select></label>
            </div>
            <div className="mt-5 flex justify-end"><Button type="submit" disabled={creating} className="bg-primary text-white hover:bg-[#8F0E15]">{creating ? "Criando…" : "Criar conta"}</Button></div>
          </form>
        )}

        <AdminTeacherInvites />

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-warn-200 bg-warn-50 p-5 dark:border-warn-900/50 dark:bg-warn-950/30"><div className="flex items-center justify-between"><span className="text-sm font-medium text-warn-800 dark:text-warn-200">Aguardando análise</span><Clock3 size={19} className="text-warn-700 dark:text-warn-300" /></div><p className="mt-2 text-3xl font-bold text-warn-900 dark:text-warn-100">{pendingCount}</p></div>
          <div className="rounded-lg border border-success-200 bg-success-50 p-5 dark:border-success-900/50 dark:bg-success-950/30"><div className="flex items-center justify-between"><span className="text-sm font-medium text-success-800 dark:text-success-200">Contas aprovadas</span><ShieldCheck size={19} className="text-success-700 dark:text-success-300" /></div><p className="mt-2 text-3xl font-bold text-success-900 dark:text-success-100">{approvedCount}</p></div>
          <div className="rounded-lg border border-border dark:border-border bg-white dark:bg-card p-5"><div className="flex items-center justify-between"><span className="text-sm font-medium text-muted-foreground dark:text-muted-foreground">Excluídas logicamente</span><Trash2 size={19} className="text-muted-foreground dark:text-muted-foreground" /></div><p className="mt-2 text-3xl font-bold text-foreground dark:text-foreground">{deletedCount}</p></div>
        </div>

        <section className="overflow-hidden rounded-lg border border-border dark:border-border bg-white dark:bg-card shadow-sm">
          <div className="flex flex-col gap-4 border-b border-border dark:border-border p-5 lg:flex-row lg:items-center lg:justify-between">
            <label className="relative block flex-1 lg:max-w-sm"><span className="sr-only">Pesquisar usuários</span><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-muted-foreground" /><input value={query} onChange={(event) => { setQuery(event.target.value); setCurrentPage(1); }} placeholder="Buscar por nome, email ou telefone" className="h-11 w-full rounded-lg border border-border dark:border-border pl-10 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
            <div className="w-full lg:hidden">
              <details className="group rounded-lg border border-border dark:border-border bg-muted/60 dark:bg-card/60 p-3">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-black text-foreground">Filtros e ferramentas <span className="rounded-lg bg-white dark:bg-card px-2 py-1 text-[10px] text-muted-foreground dark:text-muted-foreground">{[roleFilter !== "all", statusFilter !== "all"].filter(Boolean).length} ativo(s)</span></summary>
                <div className="mt-3 grid gap-2">
                  <select aria-label="Filtrar usuários por papel" value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value as "all" | Role); setCurrentPage(1); }} className="h-11 rounded-lg border border-border dark:border-border bg-white dark:bg-card px-3 text-sm text-foreground dark:text-muted-foreground outline-none focus:border-primary"><option value="all">Todos os papéis</option><option value="user">Alunos</option><option value="professor">Professores</option>{isSuperadmin && <option value="admin">Administradores</option>}{isSuperadmin && <option value="super_admin">Superadministrador</option>}</select>
                  <select aria-label="Filtrar usuários por status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as StatusFilter); setCurrentPage(1); }} className="h-11 rounded-lg border border-border dark:border-border bg-white dark:bg-card px-3 text-sm text-foreground dark:text-muted-foreground outline-none focus:border-primary"><option value="all">Todos os status</option><option value="pending">Pendentes</option><option value="approved">Aprovados</option><option value="rejected">Recusados</option><option value="deleted">Excluídos</option></select>
                  <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => void fetchUsers()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border dark:border-border px-3 text-sm font-semibold text-foreground dark:text-muted-foreground transition hover:border-primary hover:text-primary" aria-label="Atualizar lista"><RefreshCw size={16} />Atualizar</button>{isSuperadmin && <a href="/api/admin/export-users" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition hover:bg-[#8F0E15] shadow-sm" download><Download size={16} />CSV</a>}</div>
                </div>
              </details>
            </div>
            <div className="hidden flex-wrap gap-2 lg:flex">
              <select aria-label="Filtrar usuários por papel" value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value as "all" | Role); setCurrentPage(1); }} className="h-11 rounded-lg border border-border dark:border-border bg-white dark:bg-card px-3 text-sm text-foreground dark:text-muted-foreground outline-none focus:border-primary"><option value="all">Todos os papéis</option><option value="user">Alunos</option><option value="professor">Professores</option>{isSuperadmin && <option value="admin">Administradores</option>}{isSuperadmin && <option value="super_admin">Superadministrador</option>}</select>
              <select aria-label="Filtrar usuários por status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as StatusFilter); setCurrentPage(1); }} className="h-11 rounded-lg border border-border dark:border-border bg-white dark:bg-card px-3 text-sm text-foreground dark:text-muted-foreground outline-none focus:border-primary"><option value="all">Todos os status</option><option value="pending">Pendentes</option><option value="approved">Aprovados</option><option value="rejected">Recusados</option><option value="deleted">Excluídos</option></select>
              <button type="button" onClick={() => void fetchUsers()} className="inline-flex h-11 items-center gap-2 rounded-lg border border-border dark:border-border px-3 text-sm font-semibold text-foreground dark:text-muted-foreground transition hover:border-primary hover:text-primary" aria-label="Atualizar lista"><RefreshCw size={16} />Atualizar</button>
              {isSuperadmin && <a href="/api/admin/export-users" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-white transition hover:bg-[#8F0E15] shadow-sm" download><Download size={16} />Exportar CSV</a>}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3 p-6"><div className="h-16 animate-pulse rounded-lg bg-muted dark:bg-muted" /><div className="h-16 animate-pulse rounded-lg bg-muted dark:bg-muted" /><div className="h-16 animate-pulse rounded-lg bg-muted dark:bg-muted" /></div>
          ) : filteredUsers.length === 0 ? (
            <div className="empty-state px-6 py-16"><UserRound size={32} className="mx-auto text-muted-foreground dark:text-muted-foreground" /><p className="mt-3 font-semibold text-foreground dark:text-foreground">{error && users.length === 0 ? "Não foi possível carregar as pessoas" : "Nenhum usuário encontrado"}</p><p className="mt-1 text-base text-muted-foreground dark:text-muted-foreground">{error && users.length === 0 ? "Isso não quer dizer que não haja contas cadastradas." : "Ajuste os filtros ou aguarde novos cadastros."}</p>{error && users.length === 0 && <Button type="button" onClick={() => void fetchUsers()} className="mt-4 min-h-11 bg-primary text-white hover:bg-[#8F0E15]">Tentar novamente</Button>}</div>
          ) : (
            <>
              <div className="divide-y divide-border dark:divide-border 2xl:hidden">
                {paginatedUsers.map((user) => {
                  const isPrincipal = isSuperadminAccount({ email: user.email, role: user.role });
                  const isBusy = busyId === user.id;
                  return (
                    <article key={user.id} className={`space-y-4 p-4 ${user.deletedAt ? "bg-muted/60 dark:bg-card/40" : "bg-white dark:bg-card"}`}>
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/5 font-bold text-primary">{(user.name || user.email || "?").slice(0, 1).toUpperCase()}</div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2"><p className="truncate font-bold text-foreground dark:text-foreground">{user.name || "Sem nome"}</p>{isPrincipal && <span className="rounded-lg bg-primary/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary">Principal</span>}{isManualExternalUser(user) && <span className="rounded-lg bg-warn-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-warn-800">Certificado externo</span>}{user.emailVerified === false && <span className="rounded-lg bg-primary/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-primary">E-mail não verificado</span>}</div>
                          <p className="truncate text-xs text-muted-foreground dark:text-muted-foreground">{isManualExternalUser(user) ? "Usuário técnico · sem login no site" : (user.email || "E-mail não informado")}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground dark:text-muted-foreground">Cadastro: {formatDate(user.createdAt)} · Último acesso: {formatDate(user.lastSignedIn)}</p>
                        </div>
                        <span className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold ${statusClasses(user.approvalStatus, user.deletedAt)}`}>{user.deletedAt ? "Excluído" : statusLabels[user.approvalStatus]}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="text-[10px] font-black uppercase tracking-wide text-muted-foreground dark:text-muted-foreground">Papel<select value={user.role} disabled={isPrincipal || isBusy || Boolean(user.deletedAt)} onChange={(event) => { const role = event.target.value as Role; if (role !== user.role) setPendingRole({ user, role }); }} className="mt-1 h-11 w-full rounded-lg border border-border dark:border-border bg-white dark:bg-card px-2 text-xs font-semibold text-foreground dark:text-muted-foreground outline-none focus:border-primary disabled:bg-muted"><option value="user">Aluno</option><option value="professor">Professor</option>{isSuperadmin && <option value="admin">Administrador</option>}{user.role === "super_admin" && <option value="super_admin">Superadministrador</option>}</select></label>
                        {user.role === "user" ? <label className="text-[10px] font-black uppercase tracking-wide text-muted-foreground dark:text-muted-foreground">Professor responsável<select value={user.teacherId ?? ""} disabled={isBusy || Boolean(user.deletedAt)} onChange={(event) => void updateUser(user.id, { teacherId: event.target.value ? Number(event.target.value) : null }, "Professor responsável atualizado.")} className="mt-1 h-11 w-full rounded-lg border border-border dark:border-border bg-white dark:bg-card px-2 text-xs font-semibold text-foreground dark:text-muted-foreground outline-none focus:border-primary disabled:bg-muted"><option value="">Nenhum</option>{user.teacherId && !teachers.some((teacher) => teacher.id === user.teacherId) && <option value={user.teacherId}>Professor atual (indisponível)</option>}{teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{personOptionLabel(teacher)}</option>)}</select></label> : <div className="rounded-lg bg-muted/60 dark:bg-card/60 px-3 py-2 text-[11px] text-muted-foreground dark:text-muted-foreground">Sem professor responsável</div>}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {user.deletedAt ? (
                          !isPrincipal ? (
                            <>
                              <Button size="sm" variant="outline" disabled={isBusy} onClick={() => void handleRestore(user)} className="flex-1 gap-1.5 border-success-200 text-success-700"><RefreshCw size={15} />Recuperar</Button>
                              {isSuperadmin && <Button size="sm" variant="destructive" disabled={isBusy} onClick={() => setPendingPermanentDelete(user)} className="flex-1 gap-1.5"><Trash2 size={15} />Excluir definitivamente</Button>}
                            </>
                          ) : null
                        ) : (
                          <>
                            {user.approvalStatus === "pending" ? (
                              <>
                                <Button size="sm" disabled={isBusy} onClick={() => void updateUser(user.id, { approvalStatus: "approved" }, "Conta aprovada com sucesso.")} className="flex-1 gap-1.5 bg-success-600 text-white hover:bg-success-700"><Check size={15} />Aprovar</Button>
                                <Button size="sm" variant="outline" disabled={isBusy} onClick={() => void updateUser(user.id, { approvalStatus: "rejected" }, "Solicitação recusada.")} className="flex-1 gap-1.5 border-primary/25 text-primary"><X size={15} />Recusar</Button>
                              </>
                            ) : null}
                            {user.approvalStatus === "rejected" ? <Button size="sm" variant="outline" disabled={isBusy} onClick={() => void updateUser(user.id, { approvalStatus: "approved" }, "Conta aprovada com sucesso.")} className="flex-1 gap-1.5 border-success-200 text-success-700"><Check size={15} />Liberar</Button> : null}
                            {!isPrincipal ? <Button size="sm" variant="destructive" disabled={isBusy} onClick={() => setPendingDelete(user)} className="gap-1.5" aria-label={`Excluir ${user.role === "professor" ? "professor" : isManualExternalUser(user) ? "usuário técnico de certificado externo" : "usuário"} ${user.name || user.email}`}><Trash2 size={16} />{user.role === "professor" ? "Excluir professor" : isManualExternalUser(user) ? "Excluir usuário externo" : "Excluir usuário"}</Button> : null}
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="hidden overflow-x-auto 2xl:block" tabIndex={0} role="region" aria-label="Tabela de usuários (role para o lado se precisar)">
                <table className="data-table w-full min-w-[60rem] table-fixed text-left">
                  <colgroup><col className="w-[25%]" /><col className="w-[12%]" /><col className="w-[16%]" /><col className="w-[8%]" /><col className="w-[10%]" /><col className="w-[9%]" /><col className="w-[20%]" /></colgroup>
                <thead className="bg-muted/60 dark:bg-card/60 text-xs uppercase tracking-wide text-muted-foreground dark:text-muted-foreground"><tr><th className="px-3 py-4 font-semibold">Usuário</th><th className="px-3 py-4 font-semibold">Papel</th><th className="px-3 py-4 font-semibold">Professor Responsável</th><th className="px-3 py-4 font-semibold">Ofertas</th><th className="px-3 py-4 font-semibold">Acesso</th><th className="px-3 py-4 font-semibold">Cadastro</th><th className="px-3 py-4 text-right font-semibold">Ações</th></tr></thead>
                <tbody className="divide-y divide-border dark:divide-border">
                  {paginatedUsers.map((user) => {
                    const isPrincipal = isSuperadminAccount({ email: user.email, role: user.role });
                    const isBusy = busyId === user.id;
                    return <tr key={user.id} className={user.deletedAt ? "bg-muted/60 dark:bg-card/40" : "hover:bg-muted/60 dark:hover:bg-stone-800/50"}>
                      <td data-label="Usuário" className="min-w-0 break-words px-3 py-4"><div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/5 font-semibold text-primary">{(user.name || user.email || "?").slice(0, 1).toUpperCase()}</div><div className="min-w-0"><p className="break-words font-semibold text-foreground dark:text-foreground">{user.name || "Sem nome"}{isPrincipal && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">Principal</span>}{isManualExternalUser(user) && <span className="ml-2 rounded-full bg-warn-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-warn-800">Certificado externo</span>}{user.emailVerified === false && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">E-mail não verificado</span>}</p><p className="break-all text-sm text-muted-foreground dark:text-muted-foreground">{user.email || "E-mail não informado"}</p></div></div></td>
                      <td data-label="Papel" className="px-3 py-4"><select aria-label={`Papel de ${user.name || user.email || "usuário"}`} value={user.role} disabled={isPrincipal || isBusy || Boolean(user.deletedAt)} onChange={(event) => { const role = event.target.value as Role; if (role !== user.role) setPendingRole({ user, role }); }} className="h-11 w-full min-w-0 rounded-lg border border-border dark:border-border bg-white dark:bg-card px-3 text-sm font-medium text-foreground dark:text-muted-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-muted"><option value="user">Aluno</option><option value="professor">Professor</option>{isSuperadmin && <option value="admin">Administrador</option>}{user.role === "super_admin" && <option value="super_admin">Superadministrador</option>}</select></td>
                      <td data-label="Professor Responsável" className="px-3 py-4">{user.role === "user" ? (<select aria-label={`Professor responsável por ${user.name || user.email || "usuário"}`} value={user.teacherId ?? ""} disabled={isBusy || Boolean(user.deletedAt)} onChange={(event) => void updateUser(user.id, { teacherId: event.target.value ? Number(event.target.value) : null }, "Professor responsável atualizado.")} className="h-11 w-full min-w-0 rounded-lg border border-border dark:border-border bg-white dark:bg-card px-3 text-sm font-medium text-foreground dark:text-muted-foreground outline-none focus:border-primary disabled:cursor-not-allowed disabled:bg-muted"><option value="">Nenhum</option>{user.teacherId && !teachers.some((teacher) => teacher.id === user.teacherId) && <option value={user.teacherId}>Professor atual (indisponível)</option>}{teachers.map((t) => (<option key={t.id} value={t.id}>{personOptionLabel(t)}</option>))}</select>) : (<span className="text-xs text-muted-foreground dark:text-muted-foreground">—</span>)}</td>
                      <td data-label="Ofertas" className="px-3 py-4"><span className="inline-flex rounded-lg border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 dark:border-stone-800/50 dark:bg-stone-900/30 dark:text-brand-100">{user.offerCount || 0}</span></td>
                      <td data-label="Acesso" className="px-3 py-4"><span className={`inline-flex rounded-lg px-2.5 py-1 text-xs font-semibold ${statusClasses(user.approvalStatus, user.deletedAt)}`}>{user.deletedAt ? "Excluído" : statusLabels[user.approvalStatus]}</span></td>
                      <td data-label="Cadastro" className="px-3 py-4 text-sm text-muted-foreground dark:text-muted-foreground">{formatDate(user.createdAt)}</td>
                      <td data-label="Ações" className="px-3 py-4 align-top"><div className="flex flex-wrap justify-end gap-2">{user.deletedAt ? (!isPrincipal ? <><Button size="sm" variant="outline" disabled={isBusy} onClick={() => void handleRestore(user)} className="gap-1.5 border-success-200 text-success-700 hover:bg-success-50"><RefreshCw size={15} />Recuperar</Button>{isSuperadmin && <Button size="sm" variant="destructive" disabled={isBusy} onClick={() => setPendingPermanentDelete(user)} className="max-w-full gap-1.5 whitespace-normal text-left leading-tight" aria-label={`Excluir ${user.name || user.email} definitivamente`}><Trash2 size={15} />Excluir definitivamente</Button>}</> : null) : <>{user.approvalStatus === "pending" && <><Button size="sm" disabled={isBusy} onClick={() => void updateUser(user.id, { approvalStatus: "approved" }, "Conta aprovada com sucesso.")} className="gap-1.5 bg-success-600 text-white hover:bg-success-700"><Check size={15} />Aprovar</Button><Button size="sm" variant="outline" disabled={isBusy} onClick={() => void updateUser(user.id, { approvalStatus: "rejected" }, "Solicitação recusada.")} className="gap-1.5 border-primary/25 text-primary hover:bg-primary/5"><X size={15} />Recusar</Button></>}{user.approvalStatus === "rejected" && <Button size="sm" variant="outline" disabled={isBusy} onClick={() => void updateUser(user.id, { approvalStatus: "approved" }, "Conta aprovada com sucesso.")} className="gap-1.5 border-success-200 text-success-700 hover:bg-success-50"><Check size={15} />Liberar</Button>}{!isPrincipal && <Button size="sm" variant="destructive" disabled={isBusy} onClick={() => setPendingDelete(user)} className="gap-1.5" aria-label={`Excluir ${user.role === "professor" ? "professor" : isManualExternalUser(user) ? "usuário técnico de certificado externo" : "usuário"} ${user.name || user.email}`}><Trash2 size={16} />{user.role === "professor" ? "Excluir professor" : isManualExternalUser(user) ? "Excluir usuário externo" : "Excluir usuário"}</Button>}</>}</div></td>
                    </tr>;
                  })}
                </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground dark:text-muted-foreground">
            Mostrando {filteredUsers.length === 0 ? 0 : (safePage - 1) * pageSize + 1} a {Math.min(filteredUsers.length, safePage * pageSize)} de {filteredUsers.length} usuários (Total: {users.length})
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
            >
              Anterior
            </Button>
            <span className="text-sm font-medium text-foreground dark:text-muted-foreground">
              Página {safePage} de {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
            >
              Próxima
            </Button>
            <Link href="/admin" className="ml-2 inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-5 text-base font-semibold text-card-foreground shadow-sm transition hover:border-primary/25 hover:bg-accent">
              <ChevronDown size={16} className="rotate-90" aria-hidden="true" />
              Voltar para o painel
            </Link>
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={pendingRole !== null}
        title="Trocar papel desta conta?"
        description={pendingRole ? `${pendingRole.user.name || pendingRole.user.email || "Esta conta"} sai de ${roleLabels[pendingRole.user.role]} para ${roleLabels[pendingRole.role]}. ${pendingRole.role === "admin" ? "Administrador gerencia alunos, professores, cursos e aprovações." : pendingRole.role === "professor" ? "Professor acessa a área do professor e os cursos vinculados a ele." : "Aluno perde o acesso às áreas de professor/administração."} A troca vale na hora, fica registrada na auditoria e pode ser desfeita trocando de volta.` : ""}
        confirmLabel={pendingRole ? `Tornar ${roleLabels[pendingRole.role]}` : "Confirmar"}
        busyLabel="Trocando…"
        busy={pendingRole !== null && busyId === pendingRole.user.id}
        requireText={pendingRole?.role === "admin" ? (pendingRole.user.email || undefined) : undefined}
        requireTextLabel="Promoção a administrador: digite o e-mail da conta para confirmar"
        onCancel={() => setPendingRole(null)}
        onConfirm={() => { const target = pendingRole; setPendingRole(null); if (target) void updateUser(target.user.id, { role: target.role }, `Papel atualizado para ${roleLabels[target.role]}.`); }}
      />
      <ConfirmDialog open={pendingUnverified !== null} title="E-mail ainda não confirmado" description="Esta conta foi criada com e-mail e senha, mas o e-mail ainda não foi confirmado pela pessoa. Aprovar ou promover sem essa prova pode liberar uma conta criada por outra pessoa com o e-mail dela. Só continue se você conferiu a identidade por outra via (por exemplo, pessoalmente ou por um canal já conhecido)." confirmLabel="Conferi a identidade, continuar" busyLabel="Atualizando…" busy={pendingUnverified !== null && busyId === pendingUnverified.userId} onCancel={() => setPendingUnverified(null)} onConfirm={() => { const target = pendingUnverified; setPendingUnverified(null); if (target) void updateUser(target.userId, { ...target.payload, confirmUnverifiedEmail: true }, target.successMessage); }} />
      <ConfirmDialog open={pendingDelete !== null} title="Excluir conta?" description={pendingDelete ? `Excluir logicamente a conta de ${pendingDelete.name || pendingDelete.email}? O histórico será preservado.` : ""} confirmLabel="Excluir conta" busyLabel="Excluindo…" busy={pendingDelete !== null && busyId === pendingDelete.id} onCancel={() => setPendingDelete(null)} onConfirm={() => { const target = pendingDelete; setPendingDelete(null); if (target) void handleDelete(target); }} />
      <ConfirmDialog open={pendingPermanentDelete !== null} title="Excluir definitivamente?" description={pendingPermanentDelete ? `Isso vai apagar PERMANENTEMENTE a conta e os dados pessoais de ${pendingPermanentDelete.name || pendingPermanentDelete.email} (progresso, notas, avaliações, mensagens, etc.). Essa ação não pode ser desfeita.` : ""} confirmLabel="Excluir definitivamente" busyLabel="Excluindo…" busy={pendingPermanentDelete !== null && busyId === pendingPermanentDelete.id} requireText={pendingPermanentDelete?.email || undefined} requireTextLabel="Digite o e-mail da conta para confirmar" onCancel={() => setPendingPermanentDelete(null)} onConfirm={() => { const target = pendingPermanentDelete; setPendingPermanentDelete(null); if (target) void handlePermanentDelete(target); }} />
    </div>
  );
}
