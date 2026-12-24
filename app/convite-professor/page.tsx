"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn, signOut, useSession } from "next-auth/react";
import { GraduationCap, Loader2, ShieldCheck } from "lucide-react";

const STORAGE_KEY = "teacher-invite-token";

type InviteInfo = { name: string; email: string; expiresAt: string };

export default function ConviteProfessorPage() {
  const router = useRouter();
  const { data: session, status, update } = useSession();
  const [token, setToken] = useState<string | null>(null);
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
    // Token vem no fragmento (#token=...): não vai para servidor nem log.
    // Guardado só nesta aba para sobreviver ao login com o Google.
    const fromHash = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token");
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    const value = fromHash || stored;
    if (fromHash) {
      window.sessionStorage.setItem(STORAGE_KEY, fromHash);
      window.history.replaceState({}, "", "/convite-professor");
    }
    if (!value) {
      setError("Link de convite incompleto. Abra o link exatamente como a administração enviou.");
      return;
    }
    setToken(value);
    void (async () => {
      try {
        const response = await fetch("/api/teacher-invites/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: value }),
        });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok) throw new Error(data.error || "Convite inválido, expirado ou já utilizado.");
        setInvite(data.invite);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Não foi possível conferir o convite.");
      }
    })();
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, []);

  const sessionEmail = session?.user?.email?.trim().toLowerCase() ?? null;
  const emailMatches = Boolean(invite && sessionEmail && invite.email.trim().toLowerCase() === sessionEmail);

  async function acceptInvite() {
    if (!token || accepting) return;
    setAccepting(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/teacher-invites/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível aceitar o convite.");
      window.sessionStorage.removeItem(STORAGE_KEY);
      setFeedback(data.message || "Convite aceito.");
      await update();
      router.push(data.redirectTo || "/professor");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Não foi possível aceitar o convite.");
    } finally {
      setAccepting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-2xl items-center px-4 py-10">
      <section className="surface-card w-full space-y-5 p-6 sm:p-8" aria-labelledby="invite-title">
        <div>
          <p className="section-kicker">Convite de professor</p>
          <h1 id="invite-title" className="mt-2 flex items-center gap-2 text-2xl font-black text-foreground sm:text-3xl">
            <GraduationCap size={28} aria-hidden="true" /> Atuar como professor
          </h1>
        </div>

        {error && <p role="alert" className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-base font-medium text-foreground">{error}</p>}

        {!error && !invite && (
          <p className="flex items-center gap-2 text-base text-muted-foreground" role="status">
            <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Conferindo o convite…
          </p>
        )}

        {invite && (
          <>
            <p className="text-base leading-7 text-foreground">
              Olá, <strong>{invite.name}</strong>. Você foi convidado(a) para atuar como
              professor(a) na plataforma Anderson Palafoz, com a conta{" "}
              <strong className="break-all">{invite.email}</strong>. O convite vale até{" "}
              {new Date(invite.expiresAt).toLocaleDateString("pt-BR")}.
            </p>
            <p className="flex items-start gap-2 text-base leading-7 text-muted-foreground">
              <ShieldCheck size={18} className="mt-1 shrink-0" aria-hidden="true" />
              Aceitar libera a área do professor para esta conta. Nada muda até você confirmar abaixo.
            </p>

            {status === "loading" && (
              <p className="flex items-center gap-2 text-base text-muted-foreground" role="status">
                <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Conferindo sua sessão…
              </p>
            )}

            {status === "unauthenticated" && (
              <div className="space-y-3">
                <p className="text-base leading-7 text-foreground">
                  Entre com o e-mail convidado para aceitar. Se ainda não tem conta, entrar com o Google cria a sua.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void signIn("google", { callbackUrl: "/convite-professor" })}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15]"
                  >
                    Entrar com o Google
                  </button>
                  <Link
                    href="/login?callbackUrl=/convite-professor"
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-5 py-3 text-base font-bold text-foreground transition hover:border-primary/40"
                  >
                    Entrar com e-mail e senha
                  </Link>
                </div>
              </div>
            )}

            {status === "authenticated" && !emailMatches && (
              <div className="space-y-3">
                <p role="alert" className="rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-base font-medium text-foreground">
                  Você está conectado como <strong className="break-all">{sessionEmail}</strong>, mas o convite é para{" "}
                  <strong className="break-all">{invite.email}</strong>. Saia e entre com o e-mail convidado.
                </p>
                <button
                  type="button"
                  onClick={() => void signOut({ callbackUrl: "/convite-professor" })}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-5 py-3 text-base font-bold text-foreground transition hover:border-primary/40"
                >
                  Sair e trocar de conta
                </button>
              </div>
            )}

            {status === "authenticated" && emailMatches && (
              <button
                type="button"
                disabled={accepting}
                onClick={() => void acceptInvite()}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {accepting ? "Aceitando…" : "Aceitar convite de professor"}
              </button>
            )}
          </>
        )}

        {feedback && <p role="status" className="text-base font-semibold leading-7 text-foreground">{feedback}</p>}
      </section>
    </main>
  );
}
