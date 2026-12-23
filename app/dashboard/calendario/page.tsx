"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, CheckCircle2, Clock, Database, ExternalLink, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { signIn } from "next-auth/react";

type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  status: string;
  source: "database" | "google";
  kind: string;
};

type CalendarPayload = {
  eventos: CalendarEvent[];
  sources: { database: number; google: number };
  google: { connected: boolean; message?: string; code?: string };
  fetchedAt: string;
};

export default function CalendarioPage() {
  const [payload, setPayload] = useState<CalendarPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastFetched, setLastFetched] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadCalendar = useCallback(async (manual = false, signal?: AbortSignal) => {
    try {
      if (signal?.aborted) return;
      manual ? setSyncing(true) : setLoading(true);
      const response = await fetch("/api/calendar", { cache: "no-store", signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível carregar o calendário.");
      if (signal?.aborted) return;
      setLoadError(null);
      setPayload(data);
      setLastFetched(data.fetchedAt || new Date().toISOString());
      if (manual) {
        if (data.google?.connected) toast.success("Banco de dados e Google Calendar consultados novamente.");
        else toast.success("Dados acadêmicos do banco atualizados. O Google Calendar não está conectado nesta sessão.");
      }
    } catch (error) {
      if (!signal?.aborted) { const message = error instanceof Error ? error.message : "Não foi possível carregar os dados do calendário."; setLoadError(message); toast.error(message); }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setSyncing(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void loadCalendar(false, controller.signal); }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadCalendar]);

  const handleSync = async () => {
    try {
      setSyncing(true);
      const response = await fetch("/api/calendar", { method: "POST", cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar o calendário.");
      setLoadError(null);
      setPayload(data);
      setLastFetched(data.fetchedAt || new Date().toISOString());
      if (data.google?.connected) toast.success("Consulta real ao Google Calendar concluída.");
      else toast.success("Consulta real ao banco concluída; o Google Calendar ainda não está conectado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar o calendário.");
    } finally {
      setSyncing(false);
    }
  };

  const events = payload?.eventos ?? [];
  const googleConnected = payload?.google.connected ?? false;

  return (
    <main className="space-y-6 bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
      <header className="flex flex-col gap-4 border-b border-border pb-6 dark:border-border sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="section-kicker">Área do aluno</span>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Calendário e prazos</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground dark:text-muted-foreground">Eventos acadêmicos persistidos no banco e eventos realmente retornados pelo Google Calendar autorizado.</p>
        </div>
        <button type="button" onClick={handleSync} disabled={loading || syncing} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-xs font-black text-white shadow-sm transition hover:bg-[#8F0E15] disabled:cursor-not-allowed disabled:opacity-50"><RefreshCw size={16} className={syncing ? "animate-spin" : ""} />{syncing ? "Consultando…" : "Atualizar dados reais"}</button>
      </header>

      <section className={`rounded-lg border p-4 text-sm ${googleConnected ? "border-border bg-muted text-foreground dark:border-border dark:bg-card dark:text-foreground" : "border-border bg-muted text-foreground dark:border-border dark:bg-card dark:text-foreground"}`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3"><span className="mt-0.5">{googleConnected ? <CheckCircle2 className="text-success-600" size={19} /> : <ShieldAlert className="text-warn-600" size={19} />}</span><div><p className="font-bold">{googleConnected ? "Google Calendar conectado nesta sessão" : "Google Calendar não conectado nesta sessão"}</p><p className="mt-1 text-xs opacity-80">{googleConnected ? "Os eventos abaixo incluem a resposta real do calendário principal autorizado." : payload?.google.message || "Os eventos do banco continuam disponíveis. Nenhum evento do Google será inventado."}</p></div></div>
          {!googleConnected && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => signIn("google", { callbackUrl: "/dashboard/calendario" }, { prompt: "consent", access_type: "offline", scope: "openid email profile https://www.googleapis.com/auth/calendar.readonly" })} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-current px-3 py-2 text-xs font-black transition hover:bg-stone-900/5 dark:hover:bg-white/10">
                <ExternalLink size={14} /> Autorizar Google Calendar
              </button>
              {payload?.google.code === "INSUFFICIENT_SCOPE" && (
                <a href="https://console.developers.google.com/apis/api/calendar-json.googleapis.com/overview?project=248382742983" target="_blank" rel="noreferrer" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-warn-600 px-3 py-2 text-xs font-black text-white transition hover:bg-warn-700">
                  Configurar acesso no Google (opcional)
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="metric-card"><p className="text-2xl font-black text-foreground dark:text-foreground">{events.length}</p><p className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground">Eventos exibidos</p></div>
        <div className="metric-card"><p className="text-2xl font-black text-foreground dark:text-foreground">{payload?.sources.database ?? 0}</p><p className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground">Registros do banco</p></div>
        <div className="metric-card"><p className="text-2xl font-black text-foreground dark:text-foreground">{payload?.sources.google ?? 0}</p><p className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground">Eventos do Google</p></div>
      </section>

      {lastFetched && <p className="text-xs text-muted-foreground dark:text-muted-foreground">Última consulta real: {new Date(lastFetched).toLocaleString("pt-BR")}</p>}

      {loading ? (
        <div role="status" aria-live="polite" className="surface-card flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground dark:text-muted-foreground"><Loader2 className="animate-spin text-primary" size={20} aria-hidden="true" /> Consultando dados reais…</div>
      ) : loadError && !payload ? (
        <div role="alert" className="empty-state p-6 sm:p-10"><ShieldAlert className="mx-auto text-primary" size={36} aria-hidden="true" /><h2 className="mt-4 text-lg font-black text-foreground dark:text-foreground">Não foi possível consultar o calendário</h2><p className="mx-auto mt-2 max-w-md text-base leading-6 text-muted-foreground dark:text-muted-foreground">{loadError} Isso não quer dizer que não haja eventos.</p><button type="button" onClick={() => void loadCalendar(true)} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div>
      ) : events.length === 0 ? (
        <div className="empty-state p-12"><Calendar className="mx-auto text-muted-foreground dark:text-muted-foreground" size={42} /><p className="mt-4 text-base font-black text-foreground dark:text-foreground">Nenhum evento encontrado no período consultado.</p><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground dark:text-muted-foreground">Isso significa que não há prazos persistidos para seus cursos e, {googleConnected ? "neste período, o Google Calendar também não retornou eventos." : "como a conta Google não está conectada, somente os dados do banco foram consultados."}</p></div>
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <article key={event.id} className="surface-card flex flex-col gap-4 p-5 transition hover:shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-4"><div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg ${event.source === "google" ? "border border-border bg-muted text-brand-700 dark:border-border dark:bg-card dark:text-brand-200" : "border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300"}`}>{event.source === "google" ? <Calendar size={22} /> : <Database size={22} />}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="min-w-0 break-words text-base font-black text-foreground dark:text-foreground">{event.title}</h2><span className="rounded-lg bg-muted px-2 py-1 text-base font-black uppercase text-muted-foreground dark:text-muted-foreground">{event.source === "google" ? "Google Calendar" : "Banco"}</span></div><p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-muted-foreground dark:text-muted-foreground"><Clock size={13} className="shrink-0" aria-hidden="true" /> {new Date(event.start).toLocaleString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p></div></div><span className="max-w-full self-start break-words rounded-lg bg-warn-100 px-3.5 py-1.5 text-xs font-black uppercase text-warn-700 dark:bg-warn-950/60 dark:text-warn-300 sm:self-center">{event.status}</span>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
