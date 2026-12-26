"use client";

import { useEffect, useState } from "react";
import { signIn, useSession } from "next-auth/react";
import { Download, ShieldAlert, ShieldCheck } from "lucide-react";

export function ProfilePrivacySection() {
  const { data: session } = useSession();
  const reauthAt = session?.user?.reauthAt;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, [reauthAt]);
  const googleConfirmed = session?.user?.provider === "google"
    && typeof reauthAt === "number"
    && now !== null
    && now - reauthAt <= 10 * 60 * 1000;
  const [confirmText, setConfirmText] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [showDelete, setShowDelete] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [exporting, setExporting] = useState(false);

  async function exportData() {
    if (exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/user/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || "Não foi possível baixar seus dados.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "meus-dados-anderson-palafoz.json";
      link.click();
      URL.revokeObjectURL(url);
      setCurrentPassword("");
      setFeedback("Arquivo baixado. Guarde-o em local seguro.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Não foi possível baixar seus dados.");
    } finally {
      setExporting(false);
    }
  }

  async function requestDeletion() {
    if (confirmText !== "EXCLUIR" || sending) return;
    setSending(true);
    setFeedback(null);
    try {
      const response = await fetch("/api/user/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirmText, currentPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível registrar a solicitação.");
      const due = payload.dueAt ? new Date(payload.dueAt).toLocaleDateString("pt-BR") : null;
      setFeedback(
        `${payload.message || "Solicitação registrada."}` +
        (payload.protocol ? ` Protocolo nº ${payload.protocol}.` : "") +
        (due ? ` Prazo de resposta: até ${due}.` : ""),
      );
      setShowDelete(false);
      setConfirmText("");
      setCurrentPassword("");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Não foi possível registrar a solicitação.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="surface-card space-y-5 p-6 sm:p-8" aria-labelledby="privacy-title">
      <div>
        <h2 id="privacy-title" className="text-xl font-black text-foreground">Privacidade e seus dados</h2>
        <p className="mt-2 text-base leading-7 text-muted-foreground">
          Baixe um arquivo JSON com perfil, matrículas, presença, progresso, atividades, speaking, writing, mensagens, participações, pagamentos, medalhas, pontos e certificados — sem senha, sem o áudio das gravações e sem dados de terceiros. Guarde o arquivo em local seguro: ele contém seus dados pessoais.
          A solicitação de exclusão não apaga a conta na hora: ela é registrada com protocolo, confirmação em até 2 dias úteis e resposta em até 15 dias corridos. Registro mínimo de certificado/pagamento pode ser retido pelo prazo legal, explicado na resposta.
        </p>
      </div>
      <div className="space-y-2">
        <label htmlFor="privacy-current-password" className="block text-base font-bold text-foreground">
          Senha atual (se sua conta usa senha)
        </label>
        <input
          id="privacy-current-password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          className="min-h-11 w-full max-w-md rounded-xl border border-border bg-background px-3 py-2.5 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        <p className="text-base leading-7 text-muted-foreground">
          Para baixar seus dados ou solicitar a exclusão, confirme que é você: senha atual
          ou confirmação recente com o Google (você digita a senha do Google de novo).
          Sessão aberta sozinha não basta.
        </p>
        {googleConfirmed ? (
          <p role="status" className="flex items-center gap-2 text-base font-semibold text-foreground">
            <ShieldCheck size={18} aria-hidden="true" /> Identidade confirmada com o Google. Você já pode baixar ou solicitar a exclusão.
          </p>
        ) : (
          <button
            type="button"
            onClick={() => void signIn(
              "google",
              { callbackUrl: "/dashboard/perfil" },
              { prompt: "login", max_age: "0", ...(session?.user?.email ? { login_hint: session.user.email } : {}) },
            )}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-5 py-3 text-base font-bold text-foreground transition hover:border-primary/40"
          >
            <ShieldCheck size={18} aria-hidden="true" /> Confirmar com o Google
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={exporting}
          onClick={() => void exportData()}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-base font-black text-white transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download size={18} aria-hidden="true" /> {exporting ? "Preparando..." : "Baixar meus dados (JSON)"}
        </button>
        <button
          type="button"
          onClick={() => setShowDelete((current) => !current)}
          aria-expanded={showDelete}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#B5121B] px-5 py-3 text-base font-black text-[#B5121B] transition hover:bg-[#B5121B]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
        >
          <ShieldAlert size={18} aria-hidden="true" /> Solicitar exclusão da conta
        </button>
      </div>
      {showDelete && (
        <div className="space-y-3 rounded-2xl border border-[#B5121B]/40 bg-[#B5121B]/5 p-5">
          <p className="text-base leading-7 text-foreground">
            Para confirmar o pedido, digite <strong>EXCLUIR</strong>. Sua conta continua ativa
            até a administração efetivar a exclusão.
          </p>
          <label htmlFor="delete-confirm" className="block text-base font-bold text-foreground">Confirmação</label>
          <input
            id="delete-confirm"
            type="text"
            autoComplete="off"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-base text-foreground focus:border-[#B5121B] focus:outline-none focus:ring-2 focus:ring-[#B5121B]/20"
          />
          <button
            type="button"
            disabled={confirmText !== "EXCLUIR" || sending}
            onClick={() => void requestDeletion()}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? "Registrando..." : "Registrar solicitação de exclusão"}
          </button>
        </div>
      )}
      {feedback && <p role="status" className="text-base font-semibold leading-7 text-foreground">{feedback}</p>}
    </section>
  );
}
