"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Copy, GraduationCap, Link2, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface TeacherInvite {
  id: number;
  name: string;
  email: string;
  invitedByEmail: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

function inviteStatus(invite: TeacherInvite): { label: string; pending: boolean } {
  if (invite.acceptedAt) return { label: "Aceito", pending: false };
  if (invite.revokedAt) return { label: "Revogado", pending: false };
  if (new Date(invite.expiresAt).getTime() <= Date.now()) return { label: "Expirado", pending: false };
  return { label: "Aguardando aceite", pending: true };
}

/**
 * Convite de professor: gera link de uso único (7 dias) para a
 * administração enviar pelo WhatsApp/canal que já usa — sem e-mail pago.
 * O link aparece uma única vez; no banco fica só o hash do token.
 */
export function AdminTeacherInvites() {
  const [invites, setInvites] = useState<TeacherInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<number | null>(null);

  const fetchInvites = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/teacher-invites", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Falha ao carregar convites.");
      setInvites(Array.isArray(data.invites) ? data.invites : []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar os convites.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void fetchInvites(); }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchInvites]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;
    try {
      setCreating(true);
      setError(null);
      const response = await fetch("/api/admin/teacher-invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível criar o convite.");
      setInviteUrl(data.inviteUrl);
      setName("");
      setEmail("");
      toast.success("Convite criado. Copie o link e envie para a pessoa.");
      await fetchInvites();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível criar o convite.";
      setError(message);
      toast.error(message);
    } finally {
      setCreating(false);
    }
  }

  async function copyInviteUrl() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success("Link copiado.");
    } catch {
      toast.error("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  }

  async function revokeInvite(invite: TeacherInvite) {
    if (revokingId) return;
    try {
      setRevokingId(invite.id);
      const response = await fetch(`/api/admin/teacher-invites?id=${invite.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível revogar o convite.");
      toast.success("Convite revogado. O link não funciona mais.");
      await fetchInvites();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível revogar o convite.");
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <section id="convite-professor" className="mb-8 scroll-mt-24 rounded-lg border border-border bg-white p-6 shadow-sm dark:border-border dark:bg-card" aria-labelledby="teacher-invite-title">
      <div className="mb-5">
        <h2 id="teacher-invite-title" className="flex items-center gap-2 text-xl font-semibold text-foreground dark:text-foreground">
          <GraduationCap size={22} aria-hidden="true" /> Convidar professor
        </h2>
        <p className="mt-1 text-base leading-7 text-muted-foreground dark:text-muted-foreground">
          Professor entra por convite: você gera o link, envia pelo WhatsApp e a pessoa aceita entrando
          com o e-mail convidado. Vale por 7 dias, uso único, e libera só a área do professor.
        </p>
      </div>

      {error && <div role="alert" className="mb-5 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-base font-medium text-foreground">{error}</div>}

      <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <label className="text-base font-medium text-foreground dark:text-muted-foreground">
          Nome do professor
          <input required value={name} onChange={(event) => setName(event.target.value)} className="mt-2 h-12 w-full rounded-lg border border-border px-3 text-base font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-border" />
        </label>
        <label className="text-base font-medium text-foreground dark:text-muted-foreground">
          E-mail do professor
          <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-12 w-full rounded-lg border border-border px-3 text-base font-normal outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-border" />
        </label>
        <Button type="submit" disabled={creating} className="min-h-12 bg-primary text-white hover:bg-[#8F0E15]">
          <Link2 size={17} className="mr-2" aria-hidden="true" />{creating ? "Gerando…" : "Gerar convite"}
        </Button>
      </form>

      {inviteUrl && (
        <div className="mt-5 space-y-3 rounded-lg border border-success-200 bg-success-50 p-4 dark:border-success-900/50 dark:bg-success-950/30">
          <p className="text-base font-semibold text-foreground">
            Link do convite (aparece só agora — copie e envie para a pessoa):
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <code className="min-w-0 flex-1 break-all rounded-lg bg-white px-3 py-2 text-base text-foreground dark:bg-card">{inviteUrl}</code>
            <Button type="button" onClick={() => void copyInviteUrl()} className="min-h-11 bg-primary text-white hover:bg-[#8F0E15]">
              <Copy size={16} className="mr-2" aria-hidden="true" />Copiar link
            </Button>
            <Button type="button" variant="outline" onClick={() => setInviteUrl(null)} className="min-h-11">
              <X size={16} className="mr-2" aria-hidden="true" />Fechar
            </Button>
          </div>
        </div>
      )}

      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-base font-black text-foreground">Convites recentes</h3>
          <button type="button" onClick={() => void fetchInvites()} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-base font-semibold text-foreground transition hover:border-primary hover:text-primary dark:border-border" aria-label="Atualizar convites">
            <RefreshCw size={16} aria-hidden="true" />Atualizar
          </button>
        </div>
        {loading ? (
          <p className="text-base text-muted-foreground" role="status">Carregando convites…</p>
        ) : invites.length === 0 ? (
          <p className="text-base text-muted-foreground">Nenhum convite criado ainda.</p>
        ) : (
          <ul className="divide-y divide-border dark:divide-border">
            {invites.map((invite) => {
              const status = inviteStatus(invite);
              return (
                <li key={invite.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-base font-bold text-foreground">{invite.name}</p>
                    <p className="break-all text-base text-muted-foreground">
                      {invite.email} · válido até {new Date(invite.expiresAt).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <span className="rounded-lg bg-muted px-2.5 py-1 text-base font-semibold text-foreground">{status.label}</span>
                  {status.pending && (
                    <Button type="button" variant="outline" disabled={revokingId === invite.id} onClick={() => void revokeInvite(invite)} className="min-h-11 border-primary/25 text-primary">
                      {revokingId === invite.id ? "Revogando…" : "Revogar"}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
