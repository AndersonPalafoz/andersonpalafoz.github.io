"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Loader2, MailCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

type State = "loading" | "verified" | "invalid" | "missing";

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<State>(token ? "loading" : "missing");
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState<boolean | null>(null);
  const attempted = useRef(false);

  useEffect(() => {
    if (!token || attempted.current) return;
    attempted.current = true;
    void (async () => {
      try {
        const response = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        setState(response.ok ? "verified" : "invalid");
      } catch {
        setState("invalid");
      }
    })();
  }, [token]);

  async function resend() {
    setResending(true);
    try {
      const response = await fetch("/api/auth/verify-email", { method: "PUT" });
      const payload = await response.json().catch(() => ({}));
      if (payload.verified) {
        setState("verified");
        return;
      }
      setResent(Boolean(response.ok && payload.dispatched));
    } catch {
      setResent(false);
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 py-10 text-foreground dark:bg-background dark:text-foreground">
      <div className="surface-card w-full max-w-md space-y-5 p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-muted text-primary dark:border-border dark:bg-muted dark:text-brand-300">
          {state === "verified" ? (
            <CheckCircle2 size={28} aria-hidden="true" />
          ) : state === "loading" ? (
            <Loader2 size={28} className="animate-spin" aria-hidden="true" />
          ) : state === "invalid" ? (
            <XCircle size={28} aria-hidden="true" />
          ) : (
            <MailCheck size={28} aria-hidden="true" />
          )}
        </div>
        {state === "loading" ? (
          <>
            <h1 className="text-2xl font-black">Confirmando seu e-mail…</h1>
            <p className="text-base text-muted-foreground">Só um instante.</p>
          </>
        ) : state === "verified" ? (
          <>
            <h1 className="text-2xl font-black">E-mail confirmado</h1>
            <p className="text-base text-muted-foreground">
              Pronto: seu cadastro já pode ser analisado e aprovado. Entre com seu e-mail e senha
              ou com o Google.
            </p>
            <Button asChild className="w-full">
              <Link href="/login">Entrar</Link>
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-black">Link inválido ou expirado</h1>
            <p className="text-base text-muted-foreground">
              Este link de confirmação não vale mais. Entre na sua conta e peça um novo link, ou
              entre com o Google usando o mesmo e-mail.
            </p>
            <Button onClick={() => void resend()} disabled={resending} className="w-full">
              {resending ? "Enviando…" : "Reenviar link de confirmação"}
            </Button>
            {resent === true ? (
              <p className="text-base font-semibold text-success-700">
                Novo link enviado. Confira sua caixa de entrada.
              </p>
            ) : resent === false ? (
              <p className="text-base font-semibold text-primary">
                Não foi possível enviar agora. Entre na conta e tente de novo, ou use o login com
                Google.
              </p>
            ) : null}
            <Button asChild variant="outline" className="w-full">
              <Link href="/login">Ir para o login</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerificarEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  );
}
