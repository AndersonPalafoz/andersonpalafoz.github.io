"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<"login" | "email" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get("error");
    if (!error) return;

    const isGoogleConsentError = ["AccessDenied", "OAuthCallback", "OAuthSignin"].includes(error);
    // Detalhe interno só no console; para o aluno, texto acionável (B12).
    console.error("Login: erro de autenticação", error);
    toast.error(
      isGoogleConsentError
        ? "Não foi possível entrar com o Google agora. Tente de novo ou entre com e-mail e senha; se continuar, me chame no WhatsApp."
        : "Não foi possível concluir a autenticação. Tente novamente ou use e-mail e senha.",
      { duration: 9000 },
    );
    window.history.replaceState({}, "", "/login");
  }, []);

  const getSafeCallbackUrl = () => {
    const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
    return callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/dashboard";
  };

  const handleGoogleSignIn = () => {
    signIn("google", { callbackUrl: getSafeCallbackUrl() });
  };

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Preencha o e-mail e a senha.");
      return;
    }

    try {
      setLoading(true);
      const callbackUrl = getSafeCallbackUrl();
      const result = await signIn("credentials", { email, password, redirect: false, callbackUrl });
      if (result?.error) throw new Error("E-mail ou senha inválidos.");
      toast.success("Login realizado com sucesso!");
      router.push(callbackUrl);
    } catch {
      toast.error("Erro ao autenticar. Verifique suas credenciais.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error("Informe seu e-mail cadastrado.");
      return;
    }

    try {
      setLoading(true);
      const response = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível solicitar recuperação.");
      toast.success(data.message || "Se o e-mail estiver cadastrado, enviaremos instruções.");
      setAuthMode("login");
    } catch {
      toast.error("Erro ao solicitar recuperação de senha.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="site-shell flex min-h-screen flex-col justify-center bg-muted/60 px-4 py-12 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" className="text-base font-semibold text-primary hover:underline flex min-h-11 items-center gap-1 mb-6 justify-center dark:text-brand-300">
          <ArrowLeft size={16} /> Voltar para a Página Inicial
        </Link>
        <span className="brand-logo mx-auto mb-5 block w-fit max-w-full px-3 py-2.5">
          <Image src={BRAND_ASSETS.compact} alt="Anderson Palafoz — Professor de Inglês" width={820} height={200} sizes="(max-width: 436px) 78vw, 340px" quality={85} priority className="h-auto w-[min(78vw,340px)] max-w-full object-contain dark:hidden" />
          <Image src={BRAND_ASSETS.compactOutline} alt="" aria-hidden="true" width={820} height={200} sizes="(max-width: 436px) 78vw, 340px" quality={85} className="hidden h-auto w-[min(78vw,340px)] max-w-full object-contain dark:block" />
        </span>
        <h1 className="text-center text-3xl font-black tracking-tight text-foreground">
          {authMode === "forgot" ? "Recuperar Acesso" : "Entre na sua área"}
        </h1>
        <p className="mt-2 text-center text-base text-muted-foreground">
          Aulas de inglês com Anderson Palafoz — entre para ver seus cursos e materiais.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="surface-card space-y-6 px-4 py-8 sm:px-10">
          {authMode === "forgot" ? (
            <form onSubmit={handleForgotPassword} className="space-y-4 animate-in fade-in">
              <p className="text-base text-muted-foreground">
                Digite seu e-mail cadastrado para receber um link seguro de redefinição de senha.
              </p>
              <div>
                <label htmlFor="login-forgot-email" className="block text-base font-semibold uppercase text-muted-foreground mb-1">E-mail Cadastrado</label>
                <input
                  id="login-forgot-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu.email@exemplo.com"
                  className="field-control h-11"
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full bg-primary hover:bg-primary/90 text-white font-semibold py-3 h-12 rounded-lg dark:bg-[#B5121B]">
                {loading ? <><Loader2 className="animate-spin mr-2" size={16} /> Enviando...</> : "Enviar Link de Recuperação"}
              </Button>

              <div className="text-center pt-2">
                <button type="button" onClick={() => setAuthMode("login")} className="inline-flex min-h-11 items-center text-base text-primary font-bold hover:underline dark:text-brand-300">
                  Voltar ao Login
                </button>
              </div>
            </form>
          ) : authMode === "email" ? (
            <form onSubmit={handleCredentialsLogin} className="space-y-4 animate-in fade-in">
              <div>
                <label htmlFor="login-email" className="block text-base font-semibold uppercase text-muted-foreground mb-1">E-mail</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu.email@exemplo.com"
                  className="field-control h-11"
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <label htmlFor="login-password" className="block text-base font-semibold uppercase text-muted-foreground">Senha</label>
                  <button type="button" onClick={() => setAuthMode("forgot")} className="inline-flex min-h-11 items-center text-base text-primary font-semibold hover:underline dark:text-brand-300">
                    Esqueceu a senha?
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="field-control h-11"
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full bg-primary hover:bg-primary/90 text-white font-semibold py-3 h-12 rounded-lg dark:bg-[#B5121B]">
                {loading ? <><Loader2 className="animate-spin mr-2" size={16} /> Autenticando...</> : "Entrar"}
              </Button>

              <div className="pt-2 flex justify-between items-center text-base">
                <button type="button" onClick={() => setAuthMode("login")} className="inline-flex min-h-11 items-center text-muted-foreground hover:underline">
                  Voltar às opções
                </button>
                <Link href="/cadastro" className="inline-flex min-h-11 items-center text-primary font-bold hover:underline dark:text-brand-300">
                  Criar uma conta
                </Link>
              </div>
            </form>
          ) : (
            <div className="space-y-4 animate-in fade-in">
              <Button
                onClick={handleGoogleSignIn}
                className="flex min-h-12 w-full items-center justify-center gap-3 font-semibold shadow-sm"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                Entrar com o Google
              </Button>

              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-border/70"></div>
                <span className="flex-shrink mx-4 text-muted-foreground text-xs uppercase font-bold">Ou com e-mail</span>
                <div className="flex-grow border-t border-border/70"></div>
              </div>

              <Button
                variant="outline"
                onClick={() => setAuthMode("email")}
                className="w-full h-12 rounded-lg border-border font-semibold"
              >
                <Mail size={16} className="mr-2" /> Entrar com E-mail e Senha
              </Button>
            </div>
          )}

          <div className="border-t border-border/70 pt-5 text-center text-base leading-6 text-muted-foreground">
            <p>Use um e-mail cadastrado ou entre com o Google para continuar.</p>
            <Link href="/cadastro" className="mt-2 inline-flex min-h-11 items-center font-bold text-primary hover:underline dark:text-brand-300">Ainda não tem conta? Cadastre-se</Link>
          </div>
        </div>
      </div>
  </div>
  );
}
