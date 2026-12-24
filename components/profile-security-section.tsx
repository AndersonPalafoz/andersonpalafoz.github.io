"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { ProfileInactivitySettings } from "@/components/profile-inactivity-settings";
import { twoFactorState } from "@/lib/gates-evidencia-2fa-leaderboard-cpf";

export function ProfileSecuritySection({ provider, lastSignedIn }: { provider?: string | null; lastSignedIn?: string | null }) {
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const twoFactor = twoFactorState(provider);
  const viaGoogle = twoFactor.mode === "google-account";

  async function revokeAll() {
    setSending(true); setError(null);
    try {
      const response = await fetch("/api/user/sessions/revoke", { method: "POST" });
      if (!response.ok) throw new Error("Não foi possível encerrar as sessões.");
      await signOut({ callbackUrl: "/login" });
    } catch { setError("Não foi possível encerrar as sessões. Tente novamente."); setSending(false); }
  }

  return (
    <div className="space-y-5">
      <section className="surface-card space-y-5 p-5 sm:p-8" aria-labelledby="security-title">
        <div>
          <h2 id="security-title" className="text-xl font-black text-foreground">Segurança e sessões</h2>
          <p className="mt-2 text-base leading-7 text-muted-foreground">
            Entrada atual: <strong className="text-foreground">{viaGoogle ? "Google" : "e-mail e senha"}</strong>
            {lastSignedIn ? <> · último acesso registrado em {new Date(lastSignedIn).toLocaleString("pt-BR", { timeZone: "America/Bahia" })}</> : null}.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-muted/40 p-5">
          <h3 className="flex items-center gap-2 text-base font-black text-foreground"><ShieldCheck size={19} aria-hidden="true" /> Verificação em duas etapas (2FA)</h3>
          {viaGoogle ? (
            <p className="mt-2 text-base leading-7 text-muted-foreground">Sua conta entra pelo Google, então o 2FA é o da sua conta Google. Ative ou confira em <a className="font-bold text-primary underline" href="https://myaccount.google.com/signinoptions/two-step-verification" target="_blank" rel="noopener noreferrer">myaccount.google.com</a>.</p>
          ) : (
            <p className="mt-2 text-base leading-7 text-muted-foreground">O 2FA próprio do site ainda não está disponível para contas de e-mail e senha. Use uma senha única e encerre as sessões abaixo se desconfiar de acesso indevido.</p>
          )}
        </div>
        <div className="rounded-2xl border border-border p-5">
          <h3 className="flex items-center gap-2 text-base font-black text-foreground"><KeyRound size={19} aria-hidden="true" /> Sessões abertas</h3>
          <p className="mt-2 text-base leading-7 text-muted-foreground">Encerra o acesso em todos os aparelhos, inclusive este. Você precisará entrar novamente.</p>
          {!confirming ? (
            <button type="button" onClick={() => setConfirming(true)} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#B5121B] px-5 py-3 text-base font-black text-[#B5121B] transition hover:bg-[#B5121B]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B]">
              <LogOut size={18} aria-hidden="true" /> Encerrar todas as sessões
            </button>
          ) : (
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" disabled={sending} onClick={() => void revokeAll()} className="inline-flex min-h-11 items-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white disabled:opacity-50">{sending ? "Encerrando..." : "Confirmar e sair de tudo"}</button>
              <button type="button" disabled={sending} onClick={() => setConfirming(false)} className="inline-flex min-h-11 items-center rounded-lg border border-border px-5 py-3 text-base font-black text-foreground">Cancelar</button>
            </div>
          )}
          {error && <p role="alert" className="mt-3 text-base font-semibold text-[#B5121B]">{error}</p>}
        </div>
      </section>
      <ProfileInactivitySettings />
    </div>
  );
}
