"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Check, LockKeyhole, Loader2, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function PrimeiroAcessoPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const requirements = [
    { label: "Pelo menos 12 caracteres", valid: password.length >= 12 },
    { label: "Uma letra maiúscula", valid: /[A-ZÁÀÂÃÉÊÍÓÔÕÚÇ]/.test(password) },
    { label: "Um número", valid: /\d/.test(password) },
    { label: "Um símbolo", valid: /[^A-Za-zÀ-ÿ0-9]/.test(password) },
    { label: "As senhas são iguais", valid: Boolean(password) && password === confirmation },
  ];
  const passwordIsStrong = requirements.slice(0, 4).every((requirement) => requirement.valid) && requirements[4].valid;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      if (!passwordIsStrong) { toast.error("Complete todos os requisitos da senha antes de continuar."); return; }
      setLoading(true);
      const response = await fetch("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password, confirmation }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar a senha.");
      toast.success(data.message);
      // A troca derruba sessões anteriores (inclusive esta): volta ao
      // login para entrar com a senha pessoal recém-definida.
      await signOut({ redirect: false });
      router.replace("/login");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar a senha.");
    } finally {
      setLoading(false);
    }
  }

  return <div className="flex min-h-screen items-center justify-center bg-muted/60 px-4 py-10 text-foreground dark:bg-background dark:text-foreground"><section className="surface-card w-full max-w-lg p-6 sm:p-10"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-muted text-primary dark:border-border dark:bg-muted dark:text-primary"><LockKeyhole size={26} /></div><h1 className="mt-5 text-center text-2xl font-black text-foreground">Defina sua senha pessoal</h1><p className="mt-2 text-center text-sm leading-6 text-muted-foreground dark:text-muted-foreground">Esta é a primeira entrada da sua conta externa. A senha temporária não poderá continuar sendo usada.</p><form onSubmit={handleSubmit} className="mt-7 space-y-4"><label className="block text-sm font-bold text-foreground">Nova senha<input required type="password" minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} className="field-control mt-2" placeholder="Mínimo de 12 caracteres" /></label><label className="block text-sm font-bold text-foreground">Confirmar nova senha<input required type="password" minLength={12} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className={`field-control mt-2 ${confirmation && password !== confirmation ? "border-primary/40 focus:border-primary" : ""}`} placeholder="Repita a senha" /></label><div className="rounded-2xl border border-border bg-muted/60 dark:border-border dark:bg-background p-4 text-xs leading-5 text-foreground"><div className="mb-3 flex items-center gap-2 font-black"><ShieldCheck size={15} />Requisitos da senha</div><div className="grid gap-2 sm:grid-cols-2">{requirements.map((requirement) => <div key={requirement.label} className={`flex items-center gap-2 ${requirement.valid ? "text-success-700 dark:text-success-300" : "text-muted-foreground dark:text-muted-foreground"}`}>{requirement.valid ? <Check size={15} /> : <X size={15} />}{requirement.label}</div>)}</div></div><Button type="submit" disabled={loading || !passwordIsStrong} className="h-12 w-full rounded-full bg-primary font-bold text-white hover:bg-primary/90">{loading ? <><Loader2 className="mr-2 animate-spin" size={16} />Atualizando...</> : "Salvar senha e entrar"}</Button></form></section></div>;
}
