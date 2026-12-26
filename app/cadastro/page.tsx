"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { CheckCircle2, GraduationCap, Loader2, ShieldCheck } from "lucide-react";

function AcceptanceDeclarations({
  acceptedTerms,
  setAcceptedTerms,
  adultOrGuardianDeclaration,
  setAdultOrGuardianDeclaration,
  idPrefix,
}: {
  acceptedTerms: boolean;
  setAcceptedTerms: (value: boolean) => void;
  adultOrGuardianDeclaration: boolean;
  setAdultOrGuardianDeclaration: (value: boolean) => void;
  idPrefix: string;
}) {
  return (
    <fieldset className="space-y-3 rounded-2xl border border-border/70 bg-muted/30 p-4">
      <legend className="px-1 text-sm font-black text-foreground">Aceite e declaração</legend>
      <label htmlFor={`${idPrefix}-terms`} className="flex min-h-11 items-start gap-3 text-sm font-semibold leading-6 text-foreground">
        <input id={`${idPrefix}-terms`} type="checkbox" required checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
        <span>Li e aceito os <Link href="/termos" target="_blank" className="font-bold text-primary hover:underline">Termos e Condições</Link> e a <Link href="/politica-privacidade" target="_blank" className="font-bold text-primary hover:underline">Política de Privacidade</Link>.</span>
      </label>
      <label htmlFor={`${idPrefix}-guardian`} className="flex min-h-11 items-start gap-3 text-sm font-semibold leading-6 text-foreground">
        <input id={`${idPrefix}-guardian`} type="checkbox" required checked={adultOrGuardianDeclaration} onChange={(event) => setAdultOrGuardianDeclaration(event.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
        <span>Declaro que tenho 18 anos ou mais, ou que sou o responsável legal do aluno menor (ou tenho autorização dele) para criar esta conta e acompanhar horários, faltas e progresso.</span>
      </label>
    </fieldset>
  );
}

export default function CadastroPage() {
  const { data: session, status, update } = useSession();
  const requestedRole = "student";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [adultOrGuardianDeclaration, setAdultOrGuardianDeclaration] = useState(false);
  const declarationsOk = acceptedTerms && adultOrGuardianDeclaration;
  const passwordChecks = {
    length: password.length >= 12 && password.length <= 128,
    letter: /\p{L}/u.test(password),
    uppercase: /\p{Lu}/u.test(password),
    number: /\d/.test(password),
    symbol: /[^\p{L}\p{N}]/u.test(password),
  };

  const submitRegistration = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true); setMessage(null); setError(null);
      const response = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password, acceptedTerms, adultOrGuardianDeclaration }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível criar a conta.");
      const login = await signIn("credentials", { email, password, redirect: false, callbackUrl: "/cadastro" });
      if (login?.error) throw new Error("Conta criada. Entre pela página de login para continuar.");
      await update();
      setMessage(data.verificationDispatched
        ? "Conta criada. Enviamos um link para confirmar seu e-mail — confirme para eu poder aprovar seu acesso. Depois, solicite o acesso de aluno."
        : "Conta criada. Para eu aprovar seu acesso, confirme seu e-mail pelo link enviado ou entre com o Google usando o mesmo e-mail. Depois, solicite o acesso de aluno.");
    } catch (err) { setError(err instanceof Error ? err.message : "Não foi possível criar a conta."); } finally { setSaving(false); }
  };

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setSaving(true);
      setMessage(null);
      setError(null);
      const response = await fetch("/api/user/request-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestedRole, acceptedTerms, adultOrGuardianDeclaration }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível enviar a solicitação");
      setMessage("Solicitação enviada. Eu analiso e libero seu acesso de aluno.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar a solicitação");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="site-shell min-h-screen bg-muted/60 px-4 py-8 text-foreground dark:bg-background dark:text-foreground sm:px-6 sm:py-12 lg:px-8">
      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-8">
        <section className="min-w-0">
          <p className="section-kicker">Primeiro acesso</p>
          <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight text-foreground">Crie sua conta de aluno</h1>
          <p className="mt-4 text-base leading-8 text-muted-foreground sm:text-lg">Depois da matrícula, crie sua conta de aluno. Ela começa pendente e eu libero o acesso depois de analisar o pedido.</p>
          <div className="mt-6 grid gap-3 text-sm text-muted-foreground">
            <p className="flex items-center gap-3"><CheckCircle2 className="text-success-600" size={18} /> Acesso de aluno liberado por mim após a matrícula.</p>
            <p className="flex items-center gap-3"><ShieldCheck className="text-primary" size={18} /> Conta pendente protege materiais e dados de quem já estuda comigo.</p>
            <p className="flex items-center gap-3"><GraduationCap className="text-brand-600" size={18} /> O pedido não altera permissões enquanto estiver pendente.</p>
          </div>
          <ol className="mt-7 grid grid-cols-2 gap-3" aria-label="Como funciona o cadastro">
            <li className="rounded-2xl border border-border/70 bg-card p-4"><span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-black text-white">1</span><p className="mt-3 text-sm font-black text-foreground">Crie sua conta</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Use um e-mail que você acessa.</p></li>
            <li className="rounded-2xl border border-border/70 bg-card p-4"><span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#333333] text-xs font-black text-white">2</span><p className="mt-3 text-sm font-black text-foreground">Solicite o acesso</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Eu avalio o pedido e libero o acesso.</p></li>
          </ol>
        </section>

        <section className="surface-card p-5 sm:p-8" aria-label="Formulário de cadastro">
          {status === "loading" ? (
            <div className="flex justify-center p-8"><Loader2 className="animate-spin text-primary" /></div>
          ) : !session?.user ? (
            <form onSubmit={submitRegistration} className="space-y-4" noValidate={false}>
              <h2 className="text-2xl font-black text-foreground">Criar conta</h2>
              <p className="text-sm text-muted-foreground">Depois do cadastro, solicite o acesso de aluno nesta mesma página.</p>
              <div><label htmlFor="registration-name" className="mb-1.5 block text-sm font-bold text-foreground">Nome completo</label><input id="registration-name" required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Como você gostaria de ser chamado(a)?" className="field-control" /></div>
              <div><label htmlFor="registration-email" className="mb-1.5 block text-sm font-bold text-foreground">E-mail</label><input id="registration-email" required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com" className="field-control" /></div>
              <div><label htmlFor="registration-password" className="mb-1.5 block text-sm font-bold text-foreground">Senha</label><input id="registration-password" required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} aria-describedby="password-guidance" placeholder="Crie uma senha segura" className="field-control" /><div id="password-guidance" aria-live="polite" className="mt-2 rounded-xl border border-border/70 bg-muted/35 p-3"><p className="text-xs font-bold text-foreground">Use pelo menos:</p><ul className="mt-1.5 grid gap-1 text-xs"><li className={passwordChecks.length ? "text-success-700 dark:text-success-300" : "text-muted-foreground"}>{passwordChecks.length ? "✓" : "○"} 12 a 128 caracteres</li><li className={passwordChecks.letter ? "text-success-700 dark:text-success-300" : "text-muted-foreground"}>{passwordChecks.letter ? "✓" : "○"} uma letra</li><li className={passwordChecks.uppercase ? "text-success-700 dark:text-success-300" : "text-muted-foreground"}>{passwordChecks.uppercase ? "✓" : "○"} uma letra maiúscula</li><li className={passwordChecks.number ? "text-success-700 dark:text-success-300" : "text-muted-foreground"}>{passwordChecks.number ? "✓" : "○"} um número</li><li className={passwordChecks.symbol ? "text-success-700 dark:text-success-300" : "text-muted-foreground"}>{passwordChecks.symbol ? "✓" : "○"} um símbolo</li></ul></div></div>
              <AcceptanceDeclarations idPrefix="registration" acceptedTerms={acceptedTerms} setAcceptedTerms={setAcceptedTerms} adultOrGuardianDeclaration={adultOrGuardianDeclaration} setAdultOrGuardianDeclaration={setAdultOrGuardianDeclaration} />
              <button type="submit" disabled={saving || !declarationsOk} aria-busy={saving} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-primary/90 disabled:opacity-60">{saving && <Loader2 className="animate-spin" size={18} />} {saving ? "Criando conta…" : "Criar conta"}</button>
              <p className="text-center text-sm text-muted-foreground">Já possui conta? <Link href="/login" className="font-bold text-primary hover:underline">Entrar</Link></p>
              {message && <p role="status" className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm font-semibold text-success-800 dark:border-success-900/60 dark:bg-success-950/30 dark:text-success-200">{message}</p>}
              {error && <p role="alert" className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-semibold text-brand-800 dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-200">{error}</p>}
            </form>
          ) : (
            <form onSubmit={submitRequest} className="space-y-6">
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
                <p className="text-sm text-muted-foreground">Conta conectada como</p>
                <p className="mt-1 font-semibold text-foreground">{session.user.email}</p>
              </div>
              <p className="rounded-2xl border border-border/70 bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">Você está solicitando <strong className="text-foreground">acesso de aluno</strong>. Eu analiso o pedido e libero a área do aluno.</p>
              <AcceptanceDeclarations idPrefix="request" acceptedTerms={acceptedTerms} setAcceptedTerms={setAcceptedTerms} adultOrGuardianDeclaration={adultOrGuardianDeclaration} setAdultOrGuardianDeclaration={setAdultOrGuardianDeclaration} />
              <button type="submit" disabled={saving || !declarationsOk} aria-busy={saving} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
                {saving && <Loader2 className="animate-spin" size={18} />} {saving ? "Enviando solicitação…" : "Enviar solicitação"}
              </button>
              {message && <p role="status" className="rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm font-semibold text-success-800 dark:border-success-900/60 dark:bg-success-950/30 dark:text-success-200">{message}</p>}
              {error && <p role="alert" className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-semibold text-brand-800 dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-200">{error}</p>}
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
