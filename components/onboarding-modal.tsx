'use client';

import { useState } from "react";
import { useLocalStorageSnapshot } from "@/lib/use-local-storage-snapshot";
import { Sparkles, BookOpen, ShieldCheck, ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

export function OnboardingModal() {
  const completed = useLocalStorageSnapshot("ap_onboarding_completed");
  const [step, setStep] = useState(1);
  const isOpen = completed !== "true";

  const handleComplete = () => {
    localStorage.setItem("ap_onboarding_completed", "true");
    window.dispatchEvent(new Event("ap:local-storage-changed"));
    toast.success("Onboarding concluído! Bem-vindo(a) à plataforma Anderson Palafoz.");
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in font-sans">
      <div className="bg-white dark:bg-card border border-border dark:border-border rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-6 relative">
        <div className="flex items-center justify-between border-b border-border dark:border-border pb-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary dark:bg-brand-950/60 dark:text-brand-400 flex items-center justify-center">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-foreground dark:text-foreground">Bem-vindo(a) ao Início</h3>
              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Passo {step} de 3</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleComplete}
            className="text-xs font-bold text-muted-foreground hover:text-muted-foreground dark:hover:text-white transition"
          >
            Pular
          </button>
        </div>

        {step === 1 && (
          <div className="space-y-4 text-center py-2">
            <div className="w-16 h-16 rounded-3xl bg-primary/5 dark:bg-primary/15 text-primary mx-auto flex items-center justify-center">
              <ShieldCheck size={32} />
            </div>
            <h4 className="text-xl font-black text-foreground dark:text-foreground">Conectado com Segurança</h4>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed max-w-sm mx-auto">
              Sua conta está integrada com Google Workspace e protegida por padrões avançados de segurança. Suas credenciais permanecem isoladas e sob seu controle.
            </p>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full bg-primary hover:bg-primary/90 text-white font-black py-3.5 rounded-2xl text-xs transition shadow-md flex items-center justify-center gap-2 mt-4"
            >
              Continuar <ArrowRight size={16} />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 text-center py-2">
            <div className="w-16 h-16 rounded-3xl bg-primary/5 dark:bg-primary/15 text-primary mx-auto flex items-center justify-center">
              <BookOpen size={32} />
            </div>
            <h4 className="text-xl font-black text-foreground dark:text-foreground">Explore o Catálogo de Cursos</h4>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed max-w-sm mx-auto">
              Como sua conta começa limpa e sem progresso pré-estabelecido, você tem total liberdade para escolher a trilha de inglês que melhor se adapta ao seu nível.
            </p>
            <div className="flex gap-3 mt-4">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-1/2 bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground font-bold py-3.5 rounded-2xl text-xs transition"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-1/2 bg-primary hover:bg-primary/90 text-white font-black py-3.5 rounded-2xl text-xs transition shadow-md flex items-center justify-center gap-2"
              >
                Próximo <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 text-center py-2">
            <div className="w-16 h-16 rounded-3xl bg-success-50 dark:bg-success-950/40 text-success-600 mx-auto flex items-center justify-center">
              <CheckCircle2 size={32} />
            </div>
            <h4 className="text-xl font-black text-foreground dark:text-foreground">Tudo Pronto para Começar!</h4>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed max-w-sm mx-auto">
              Você pode importar dados do Google Classroom a qualquer momento ou iniciar diretamente sua primeira matrícula no catálogo de cursos.
            </p>
            <div className="flex flex-col gap-2.5 mt-4">
              <Link
                href="/aulas"
                onClick={handleComplete}
                className="w-full bg-primary hover:bg-primary/90 text-white font-black py-3.5 rounded-2xl text-xs transition shadow-md flex items-center justify-center gap-2"
              >
                Escolher Meu Primeiro Curso <ArrowRight size={16} />
              </Link>
              <button
                type="button"
                onClick={handleComplete}
                className="w-full bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground font-bold py-3 rounded-2xl text-xs transition"
              >
                Ir para o Painel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
