'use client';

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/hooks/useAuth";
import { SuperadminOnlyNotice } from "@/components/superadmin-only-notice";
import { escapeCsvCell } from "@/lib/csv";

type AccessEvent = {
  id: number;
  userId: number | null;
  userEmail: string | null;
  eventType: string;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
};

const eventLabels: Record<string, string> = {
  login: "Login",
  material_submission: "Envio de material",
  activity_complete: "Atividade concluída",
  course_enroll: "Matrícula",
  role_change: "Alteração de papel",
  legacy_fallback_read: "Leitura de compatibilidade",
};

const detailLabels: Record<string, string> = {
  provider: "Forma de entrada", courseId: "Curso", courseTitle: "Curso",
  materialId: "Material", from: "De", to: "Para", role: "Papel",
  previousRole: "Papel anterior", newRole: "Novo papel", email: "E-mail",
  reason: "Motivo", table: "Registro", source: "Origem",
};
const detailValues: Record<string, string> = {
  google: "Google", credentials: "e-mail e senha", student: "aluno",
  professor: "professor", admin: "administrador", superadmin: "superadministrador",
};
function formatDetails(value: string | null) {
  if (!value) return "Sem detalhes";
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>;
    if (parsed.provider === "google" && Object.keys(parsed).length === 1) return "Login com Google";
    const parts = Object.entries(parsed)
      .filter(([, item]) => item !== null && item !== undefined && item !== "")
      .map(([key, item]) => `${detailLabels[key] || key}: ${detailValues[String(item)] || String(item)}`);
    return parts.length ? parts.join(" · ") : "Sem detalhes";
  } catch {
    return value;
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "medium", timeZone: "America/Bahia" }).format(new Date(value));
}

export default function AdminAccessAuditPage() {
  const { user, isLoading: authLoading, isSuperadmin } = useAuth();
  const [events, setEvents] = useState<AccessEvent[]>([]);
  const [eventType, setEventType] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reload, setReload] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  // Filtro automático com debounce de 300ms e cancelamento: digitar não
  // dispara uma busca por tecla e resposta antiga não sobrescreve a nova.
  // Sem botão "Aplicar filtros" (era morto na página 1 — F4).
  useEffect(() => {
    if (authLoading || !isSuperadmin) return;
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams({ limit: "25", offset: String(offset) });
        if (eventType) params.set("eventType", eventType);
        if (userSearch.trim()) params.set("userSearch", userSearch.trim());
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const response = await fetch(`/api/admin/access-logs?${params.toString()}`, { cache: "no-store", signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Não foi possível carregar a auditoria.");
        setEvents(body.events || []);
        setHasMore(Boolean(body.pagination?.hasMore));
        setTotal(typeof body.pagination?.total === "number" ? body.pagination.total : null);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setEvents([]);
        setHasMore(false);
        setError(cause instanceof Error ? cause.message : "Não foi possível carregar a auditoria.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [authLoading, isSuperadmin, eventType, from, offset, to, userSearch, reload]);

  if (authLoading) {
    return <div className="site-shell flex min-h-[60vh] items-center justify-center"><p className="text-base font-semibold text-muted-foreground">Carregando…</p></div>;
  }
  if (!user || !isSuperadmin) return <SuperadminOnlyNotice area="A auditoria de acessos" />;

  function exportCSV() {
    if (events.length === 0) return;
    const csv = ["Data,Usuario,Evento,IP,Detalhes", ...events.map((event) => [formatDate(event.createdAt), event.userEmail || "Usuário não identificado", eventLabels[event.eventType] || event.eventType, event.ipAddress || "Não registrado", formatDetails(event.details)].map(escapeCsvCell).join(","))].join("\\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([`\\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    link.download = `auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="page-container py-8 sm:py-10 space-y-8">
      <div className="min-w-0 rounded-lg border border-brand-100 bg-brand-50/55 p-5 dark:border-stone-800/60 dark:bg-stone-900/20 sm:p-7">
        <Link href="/admin" className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-base font-bold text-brand-700 hover:underline dark:text-brand-200"><ArrowLeft size={14} /> Centro de superadministração</Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0"><p className="text-base font-black uppercase tracking-[0.18em] text-brand-700 dark:text-brand-200">Só superadmin</p><h1 className="mt-1 flex min-w-0 items-center gap-3 break-words text-3xl font-black text-foreground"><ShieldCheck className="shrink-0 text-brand-600" size={28} /> Auditoria de acessos</h1><p className="mt-2 max-w-2xl text-base leading-relaxed text-muted-foreground">Eu vejo aqui quem entrou, o que mudou e quando — só eu tenho acesso a este registro.</p></div>
          <span className="inline-flex shrink-0 rounded-lg border border-brand-100 bg-card/80 px-3 py-2 text-base font-black uppercase tracking-wide text-stone-800 dark:border-stone-800/60 dark:bg-stone-900/40 dark:text-brand-100">Só eu vejo</span>
        </div>
      </div>

      <div className="surface-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <label className="text-base font-bold text-muted-foreground">Usuário ou email<input value={userSearch} onChange={(event) => { setUserSearch(event.target.value); setOffset(0); }} placeholder="Buscar email" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground" /></label>
        <select aria-label="Filtrar por tipo de evento" value={eventType} onChange={(event) => { setEventType(event.target.value); setOffset(0); }} className="rounded-lg border border-border bg-background px-3 py-2.5 text-base text-foreground"><option value="">Todos os eventos</option><option value="login">Login</option><option value="material_submission">Envio de material</option><option value="activity_complete">Atividade concluída</option><option value="course_enroll">Matrícula</option><option value="role_change">Alteração de papel</option><option value="legacy_fallback_read">Leitura de compatibilidade</option></select>
        <label className="text-base font-bold text-muted-foreground">De<input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setOffset(0); }} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground" /></label>
        <label className="text-base font-bold text-muted-foreground">Até<input type="date" value={to} onChange={(event) => { setTo(event.target.value); setOffset(0); }} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground" /></label>
        <p className="self-end text-base font-semibold text-muted-foreground">Os filtros valem na hora, sem botão.</p>
        <button type="button" onClick={() => { setEventType(""); setUserSearch(""); setFrom(""); setTo(""); setOffset(0); }} className="inline-flex min-h-11 items-center justify-center self-end rounded-lg border border-border px-4 py-2.5 text-base font-bold text-foreground hover:bg-muted">Limpar</button>
        <button type="button" onClick={exportCSV} disabled={loading || events.length === 0} className="inline-flex min-h-11 items-center justify-center gap-2 self-end rounded-lg border border-border px-4 py-2.5 text-base font-bold text-foreground hover:bg-muted disabled:opacity-50"><Download size={15} /> CSV da página</button>
      </div>

      {error && <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-base font-bold text-brand-800 dark:bg-primary/15 dark:text-brand-300"><p className="min-w-0 flex-1">{error} Isso não quer dizer que não haja eventos.</p><button type="button" onClick={() => setReload((value) => value + 1)} className="inline-flex min-h-11 items-center rounded-lg border border-primary/40 bg-card px-4 py-2 text-base font-black text-primary hover:bg-primary/5">Tentar de novo</button></div>}
      <div className="surface-card overflow-hidden">
        {loading ? <div className="p-12 flex justify-center gap-3 text-base text-muted-foreground"><Loader2 className="animate-spin" size={18} /> Consultando a auditoria…</div> : events.length === 0 ? <div className="p-12 text-center text-base text-muted-foreground">Nenhum evento corresponde aos filtros.</div> : <>
          <div className="space-y-3 p-3 lg:hidden">{events.map((event) => <article key={event.id} className="rounded-lg border border-border/70 bg-muted/20 p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-words text-base font-black text-foreground">{event.userEmail || "Usuário não identificado"}</p><p className="mt-1 text-base font-bold text-brand-700 dark:text-brand-200">{eventLabels[event.eventType] || event.eventType}</p></div><time className="shrink-0 text-right text-base font-semibold text-muted-foreground">{formatDate(event.createdAt)}</time></div><dl className="mt-3 grid gap-2 border-t border-border/60 pt-3 text-base"><div><dt className="font-bold text-muted-foreground">IP</dt><dd className="mt-0.5 text-foreground">{event.ipAddress || "Não registrado"}</dd></div><div><dt className="font-bold text-muted-foreground">Detalhes</dt><dd className="mt-0.5 break-words text-foreground">{formatDetails(event.details)}</dd></div></dl></article>)}</div>
          <div className="hidden overflow-x-auto lg:block"><table className="data-table w-full text-left text-base"><thead className="border-b border-border text-base uppercase text-muted-foreground"><tr><th className="px-4 py-3">Data</th><th className="px-4 py-3">Usuário</th><th className="px-4 py-3">Evento</th><th className="px-4 py-3">IP</th><th className="px-4 py-3">Detalhes</th></tr></thead><tbody>{events.map((event) => <tr key={event.id} className="border-b border-border last:border-0"><td className="px-4 py-3 whitespace-nowrap text-foreground">{formatDate(event.createdAt)}</td><td className="break-all px-4 py-3 text-foreground">{event.userEmail || "Usuário não identificado"}</td><td className="px-4 py-3 font-bold text-foreground">{eventLabels[event.eventType] || event.eventType}</td><td className="px-4 py-3 text-muted-foreground">{event.ipAddress || "Não registrado"}</td><td className="max-w-sm break-words px-4 py-3 text-muted-foreground">{formatDetails(event.details)}</td></tr>)}</tbody></table></div>
        </>}
      </div>
      <div className="flex justify-between gap-3"><button type="button" disabled={offset === 0 || loading} onClick={() => setOffset((current) => Math.max(0, current - 25))} className="rounded-lg border border-border min-h-11 px-4 py-2 text-base font-bold text-foreground disabled:opacity-50">Anterior</button><span className="self-center text-center text-base text-muted-foreground">Página {Math.floor(offset / 25) + 1}{total !== null ? ` de ${Math.max(1, Math.ceil(total / 25))} · ${total} ${total === 1 ? "evento" : "eventos"}` : ""}</span><button type="button" disabled={!hasMore || loading} onClick={() => setOffset((current) => current + 25)} className="rounded-lg border border-border min-h-11 px-4 py-2 text-base font-bold text-foreground disabled:opacity-50">Próxima</button></div>
    </div>
  );
}
