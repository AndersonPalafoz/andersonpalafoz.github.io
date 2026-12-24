"use client";

import { useCallback, useEffect, useState } from "react";
import { Calendar, Clock, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  status: string;
  source: "database";
  kind: "activity" | "class_session";
};

type CalendarPayload = {
  eventos: CalendarEvent[];
  sources: { database: number };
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
      if (manual) toast.success("Prazos das suas aulas atualizados.");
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
      toast.success("Prazos das suas aulas atualizados.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar o calendário.");
    } finally {
      setSyncing(false);
    }
  };

  const events = payload?.eventos ?? [];

  return (
    <main className="space-y-6 bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
      <header className="flex flex-col gap-4 border-b border-border pb-6 dark:border-border sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="section-kicker">Área do aluno</span>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-foreground dark:text-foreground sm:text-4xl">Calendário e prazos</h1>
          <p className="mt-2 max-w-2xl text-base leading-6 text-muted-foreground dark:text-muted-foreground">Prazos das suas atividades e aulas agendadas dos seus cursos, numa lista só.</p>
        </div>
        <button type="button" onClick={handleSync} disabled={loading || syncing} className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-normal rounded-lg bg-primary px-5 py-3 text-base font-black text-white shadow-sm transition hover:bg-[#8F0E15] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"><RefreshCw size={16} className={syncing ? "animate-spin" : ""} />{syncing ? "Atualizando…" : "Atualizar calendário"}</button>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="metric-card"><p className="text-2xl font-black text-foreground dark:text-foreground">{payload ? events.length : "—"}</p><p className="text-base font-semibold text-muted-foreground dark:text-muted-foreground">Eventos na lista</p></div>
        <div className="metric-card"><p className="text-2xl font-black text-foreground dark:text-foreground">{payload ? payload.sources.database : "—"}</p><p className="text-base font-semibold text-muted-foreground dark:text-muted-foreground">Prazos das suas aulas</p></div>
      </section>

      {lastFetched && <p className="text-base text-muted-foreground dark:text-muted-foreground">Atualizado em: {new Date(lastFetched).toLocaleString("pt-BR", { timeZone: "America/Bahia" })}</p>}

      {loading ? (
        <div role="status" aria-live="polite" className="surface-card flex items-center justify-center gap-2 p-12 text-sm text-muted-foreground dark:text-muted-foreground"><Loader2 className="animate-spin text-primary" size={20} aria-hidden="true" /> Carregando seu calendário…</div>
      ) : loadError && !payload ? (
        <div role="alert" className="empty-state p-6 sm:p-10"><ShieldAlert className="mx-auto text-primary" size={36} aria-hidden="true" /><h2 className="mt-4 text-lg font-black text-foreground dark:text-foreground">Não foi possível consultar o calendário</h2><p className="mx-auto mt-2 max-w-md text-base leading-6 text-muted-foreground dark:text-muted-foreground">{loadError} Isso não quer dizer que não haja eventos.</p><button type="button" onClick={() => void loadCalendar(true)} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2">Tentar novamente</button></div>
      ) : events.length === 0 ? (
        <div className="empty-state p-12"><Calendar className="mx-auto text-muted-foreground dark:text-muted-foreground" size={42} /><p className="mt-4 text-base font-black text-foreground dark:text-foreground">Nenhum evento encontrado no período consultado.</p><p className="mx-auto mt-2 max-w-md text-base leading-6 text-muted-foreground dark:text-muted-foreground">Não há prazo de atividade nem aula agendada para você neste período.</p></div>
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <article key={event.id} className="surface-card flex flex-col gap-4 p-5 transition hover:shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-4"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary dark:border-border dark:bg-card dark:text-brand-300">{event.kind === "class_session" ? <Calendar size={22} /> : <Clock size={22} />}</div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="min-w-0 break-words text-base font-black text-foreground dark:text-foreground">{event.title}</h2><span className="rounded-lg bg-muted px-2 py-1 text-base font-black uppercase text-muted-foreground dark:text-muted-foreground">{event.kind === "class_session" ? "Aula agendada" : "Suas aulas"}</span></div><p className="mt-1 flex flex-wrap items-center gap-1 text-base text-muted-foreground dark:text-muted-foreground"><Clock size={13} className="shrink-0" aria-hidden="true" /> {`${new Date(event.start).toLocaleString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "America/Bahia" })}${event.end && event.end !== event.start ? ` – ${new Date(event.end).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Bahia" })}` : ""}`}</p></div></div><span className="max-w-full self-start break-words rounded-lg bg-warn-100 px-3.5 py-1.5 text-base font-black uppercase text-warn-700 dark:bg-warn-950/60 dark:text-warn-300 sm:self-center">{event.status}</span>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
