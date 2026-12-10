"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Loader2, MessageSquare, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";

type NotificationItem = {
  id: number;
  type: string;
  title: string;
  message: string;
  metadata: string | null;
  readAt: string | null;
  createdAt: string;
};

function parseMetadata(notification: NotificationItem) {
  try { return notification.metadata ? JSON.parse(notification.metadata) as { courseId?: number; classId?: number } : {}; } catch { return {}; }
}

export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | "all" | "clear" | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/notifications", { cache: "no-store" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Não foi possível carregar as notificações.");
        if (!cancelled) setItems(payload.notifications || []);
      } catch (error) {
        if (!cancelled) toast.error(error instanceof Error ? error.message : "Erro ao carregar notificações.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const markRead = async (id?: number) => {
    setBusyId(id ?? "all");
    try {
      const response = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(id ? { id } : { all: true }) });
      if (!response.ok) throw new Error("Não foi possível atualizar a notificação.");
      setItems((current) => current.map((item) => id ? item.id === id ? { ...item, readAt: new Date().toISOString() } : item : { ...item, readAt: item.readAt || new Date().toISOString() }));
      toast.success(id ? "Notificação marcada como lida." : "Todas as notificações foram marcadas como lidas.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Erro ao marcar notificação."); }
    finally { setBusyId(null); }
  };

  const clearAll = async () => {
    setBusyId("clear");
    try {
      const response = await fetch("/api/notifications", { method: "DELETE" });
      if (!response.ok) throw new Error("Erro ao limpar notificações.");
      setItems([]);
      toast.success("Todas as notificações foram limpas com sucesso.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao limpar notificações.");
    } finally {
      setBusyId(null);
    }
  };

  const unread = items.filter((item) => !item.readAt).length;

  return (
    <main className="space-y-8 bg-muted/60 pb-12 text-foreground dark:bg-background dark:text-foreground">
      <header className="flex flex-col gap-4 border-b border-border pb-6 dark:border-border sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-kicker">Recados</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Notificações</h1>
          <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground">Acompanhe avisos de notas, materiais e atualizações importantes sobre seus estudos.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {unread > 0 && (
            <button
              type="button"
              onClick={() => void markRead()}
              disabled={busyId === "all"}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border dark:border-border bg-white dark:bg-card px-4 py-2 text-xs font-bold text-foreground dark:text-muted-foreground transition hover:border-primary/25 hover:text-primary disabled:opacity-60 shadow-xs"
            >
              <CheckCheck size={15} aria-hidden="true" /> Marcar todas como lidas
            </button>
          )}
          {items.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              disabled={busyId === "clear"}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-muted dark:border-border dark:bg-card px-4 py-2 text-xs font-bold text-primary dark:text-brand-300 transition hover:bg-primary/10 disabled:opacity-60 shadow-xs"
            >
              <Trash2 size={15} aria-hidden="true" /> Limpar todas
            </button>
          )}
        </div>
      </header>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-border bg-white dark:border-border dark:bg-card py-16 text-primary">
          <Loader2 className="animate-spin" size={28} aria-label="Carregando notificações" />
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state p-12">
          <Bell className="mx-auto text-muted-foreground dark:text-muted-foreground" size={42} aria-hidden="true" />
          <h2 className="mt-4 font-bold text-foreground dark:text-foreground text-base">Tudo em dia</h2>
          <p className="mt-1 text-xs text-muted-foreground">Você não possui notificações pendentes no momento.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const data = parseMetadata(item);
            return (
              <article
                key={item.id}
                className={`rounded-2xl border p-5 shadow-xs transition ${
                  item.readAt
                    ? "border-border bg-white dark:border-border dark:bg-card text-foreground dark:text-muted-foreground"
                    : "border-border bg-muted/80 text-foreground dark:border-border dark:bg-card dark:text-foreground"
                }`}
              >
                <div className="flex gap-4">
                  <div className={`mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.readAt ? "bg-muted dark:bg-muted text-muted-foreground" : "bg-primary text-white"}`}>
                    <MessageSquare size={18} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h2 className="font-black text-sm">{item.title}</h2>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground dark:text-muted-foreground">{item.message}</p>
                      </div>
                      <time className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                        {new Date(item.createdAt).toLocaleString("pt-BR")}
                      </time>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {data.courseId && (
                        <Link href={`/cursos/${data.courseId}`} className="text-xs font-bold text-primary dark:text-brand-400 hover:underline">
                          Ver curso
                        </Link>
                      )}
                      {data.classId && (
                        <Link href="/dashboard/meus-cursos" className="text-xs font-bold text-primary dark:text-brand-400 hover:underline">
                          Ver turma externa
                        </Link>
                      )}
                      {!item.readAt && (
                        <button
                          type="button"
                          onClick={() => void markRead(item.id)}
                          disabled={busyId === item.id}
                          className="text-xs font-bold text-muted-foreground dark:text-muted-foreground hover:text-primary dark:hover:text-brand-400 disabled:opacity-60"
                        >
                          Marcar como lida
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <ConfirmDialog open={confirmClearOpen} title="Limpar todas as notificações?" description="Esta ação remove todas as notificações da lista." confirmLabel="Limpar todas" busy={busyId === "clear"} onConfirm={() => { setConfirmClearOpen(false); void clearAll(); }} onCancel={() => setConfirmClearOpen(false)} />
    </main>
  );
}
