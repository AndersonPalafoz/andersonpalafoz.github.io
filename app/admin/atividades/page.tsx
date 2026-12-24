"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/hooks/useAuth";
import { SuperadminOnlyNotice } from "@/components/superadmin-only-notice";

type ActivityAction = "approve" | "reject" | "role_change" | "soft_delete" | "restore" | "create" | "payment_link_purchase";
type ActivityFilter = "all" | ActivityAction;

interface Activity {
  id: number;
  adminEmail: string;
  action: ActivityAction;
  targetName: string | null;
  targetEmail: string | null;
  details: string | null;
  createdAt: string;
  offerId?: number | null;
}

const actionLabels: Record<ActivityAction, string> = {
  approve: "Conta aprovada",
  reject: "Solicitação recusada",
  role_change: "Papel alterado",
  soft_delete: "Conta excluída",
  restore: "Conta recuperada",
  create: "Conta criada",
  payment_link_purchase: "Compra por link (entrega manual)",
};

const actionStyles: Record<ActivityAction, string> = {
  approve: "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300",
  reject: "bg-primary/5 text-primary dark:bg-primary/15 dark:text-brand-300",
  role_change: "bg-brand-50 text-brand-700 dark:bg-stone-900/40 dark:text-brand-200",
  soft_delete: "bg-muted text-foreground",
  restore: "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300",
  create: "bg-brand-50 text-brand-700 dark:bg-stone-900/40 dark:text-brand-200",
  payment_link_purchase: "bg-brand-50 text-brand-700 dark:bg-stone-900/40 dark:text-brand-200",
};

function ActionIcon({ action }: { action: ActivityAction }) {
  const props = { size: 18, strokeWidth: 2 };
  if (action === "approve") return <CheckCircle2 {...props} />;
  if (action === "reject") return <XCircle {...props} />;
  if (action === "role_change") return <UserCog {...props} />;
  if (action === "soft_delete") return <Trash2 {...props} />;
  if (action === "restore") return <ShieldCheck {...props} />;
  return <UserPlus {...props} />;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "medium", timeStyle: "short" });
}

export default function AdminActivitiesPage() {
  const { user, isLoading: authLoading, isSuperadmin } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const fetchActivities = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: "25", offset: String(offset) });
      if (filter !== "all") params.set("action", filter);
      const response = await fetch(`/api/admin/activity?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar o histórico.");
      setActivities(data.activities || []);
      setHasMore(Boolean(data.pagination?.hasMore));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar o histórico.");
    } finally {
      setLoading(false);
    }
  }, [filter, offset]);

  useEffect(() => {
    if (authLoading || !isSuperadmin) return;
    const timer = window.setTimeout(() => void fetchActivities(), 0);
    return () => window.clearTimeout(timer);
  }, [authLoading, isSuperadmin, fetchActivities]);

  const filteredActivities = useMemo(() => activities, [activities]);

  if (authLoading) {
    return <div className="site-shell flex min-h-[60vh] items-center justify-center"><p className="text-base font-semibold text-muted-foreground">Carregando…</p></div>;
  }
  if (!user || !isSuperadmin) return <SuperadminOnlyNotice area="O histórico de atividades administrativas" />;

  return (
    <div className="site-shell min-h-screen">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Link href="/admin" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary"><ArrowLeft size={16} />Voltar ao painel</Link>
            <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-primary">Histórico</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground sm:text-4xl">Atividades do super-admin</h1>
            <p className="mt-2 max-w-2xl text-muted-foreground">Histórico de aprovações, recusas, alterações de papel, exclusões lógicas e recuperações de contas.</p>
          </div>
          <Button type="button" variant="outline" onClick={() => void fetchActivities()} className="gap-2"><RefreshCw size={16} />Atualizar histórico</Button>
        </div>

        <div className="mb-6 rounded-lg border border-brand-500/30 bg-brand-50 p-4 text-stone-900 dark:bg-stone-900/40 dark:text-brand-100"><div className="flex items-start gap-3"><ShieldAlert size={19} className="mt-0.5 shrink-0" /><p>Eu deixo este registro só para consulta. Cada entrada mostra a conta afetada, quem fez a ação e quando.</p></div></div>

        <div className="mb-6 flex flex-wrap gap-2">
          <select aria-label="Filtrar atividades por tipo" value={filter} onChange={(event) => { setFilter(event.target.value as ActivityFilter); setOffset(0); }} className="field-control h-11 max-w-xs font-medium">
            <option value="all">Todas as atividades</option>
            <option value="approve">Aprovações</option>
            <option value="reject">Recusas</option>
            <option value="role_change">Alterações de papel</option>
            <option value="payment_link_purchase">Compras por link de pagamento</option>
            <option value="soft_delete">Exclusões lógicas</option>
            <option value="restore">Recuperações</option>
            <option value="create">Criações</option>
          </select>
          <span className="inline-flex h-11 items-center rounded-lg border border-border bg-card px-4 text-sm text-muted-foreground shadow-sm">{filteredActivities.length} registro(s)</span>
        </div>

        <section className="surface-card">
          {loading ? (
            <div className="space-y-4 p-6"><div className="h-20 animate-pulse rounded-lg bg-muted" /><div className="h-20 animate-pulse rounded-lg bg-muted" /><div className="h-20 animate-pulse rounded-lg bg-muted" /></div>
          ) : error ? (
            <div className="p-10 text-center"><p className="font-semibold text-primary">{error}</p><button type="button" onClick={() => void fetchActivities()} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline">Tentar novamente</button></div>
          ) : filteredActivities.length === 0 ? (
            <div className="p-12 text-center"><Clock3 size={32} className="mx-auto text-muted-foreground" /><p className="mt-3 font-semibold text-foreground">Nenhuma atividade registrada</p><p className="mt-1 text-sm text-muted-foreground">As próximas ações administrativas aparecerão aqui.</p></div>
          ) : (
            <ol className="divide-y divide-border/70">
              {filteredActivities.map((activity) => (
                <li key={activity.id} className="flex gap-4 p-5 sm:p-6">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${actionStyles[activity.action]}`}><ActionIcon action={activity.action} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start"><div><p className="font-semibold text-foreground">{actionLabels[activity.action]}</p><p className="mt-1 break-all text-sm text-muted-foreground">{activity.targetName || "Usuário sem nome"}{activity.targetEmail ? ` · ${activity.targetEmail}` : ""}</p></div><time className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground" dateTime={activity.createdAt}><Clock3 size={13} />{formatDate(activity.createdAt)}</time></div>
                    {activity.details && <p className="mt-3 break-words rounded-lg border border-border/70 bg-muted/60 px-3 py-2 text-sm text-muted-foreground">{activity.details}</p>}
                    {activity.offerId && <Link href={`/admin/relatorios-academicos?offerId=${activity.offerId}`} className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-[11px] font-bold text-brand-700 hover:bg-brand-50 dark:border-stone-800/50 dark:bg-stone-900/30 dark:text-brand-100">Oferta #{activity.offerId}</Link>}
                    <p className="mt-3 break-all text-xs text-muted-foreground">Executado por {activity.adminEmail}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
        <div className="mt-4 flex items-center justify-between gap-3"><button type="button" disabled={offset === 0 || loading} onClick={() => setOffset((current) => Math.max(0, current - 25))} className="rounded-lg border border-border min-h-11 px-4 py-2 text-base font-semibold text-foreground disabled:opacity-50">Anterior</button><span className="text-xs text-muted-foreground">Página {Math.floor(offset / 25) + 1}</span><button type="button" disabled={!hasMore || loading} onClick={() => setOffset((current) => current + 25)} className="rounded-lg border border-border min-h-11 px-4 py-2 text-base font-semibold text-foreground disabled:opacity-50">Próxima</button></div>
      </div>
    </div>
  );
}
