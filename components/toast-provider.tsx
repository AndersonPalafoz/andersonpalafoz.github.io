"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";

/**
 * Toasts nas cores da identidade: vermelho da marca para erro, verde-sálvia
 * para sucesso, âmbar para aviso e neutro (cinza/borda, com ícone) para
 * informação — decisão da varredura 09/12/2026, reversível: o azul anterior
 * era o único azul do sistema fora de links. Vermelho fica reservado a erro
 * e verde a sucesso.
 *
 * Posição responsiva (ALP2-08): em telas pequenas o toast fica embaixo e
 * centralizado, para não cobrir a topbar (menu e sino); a partir de `md`
 * volta para o canto superior direito.
 */
export function ToastProvider() {
  const [position, setPosition] = useState<"bottom-center" | "top-right">("bottom-center");
  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    const apply = () => setPosition(query.matches ? "top-right" : "bottom-center");
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return (
    <Toaster
      position={position}
      closeButton
      toastOptions={{
        duration: 4200,
        classNames: {
          toast: "font-sans border-border bg-card text-card-foreground shadow-lg",
          description: "text-muted-foreground",
          success:
            "border-success-200 bg-success-50 text-success-800 dark:border-success-800 dark:bg-success-950 dark:text-success-200",
          error:
            "border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-200",
          warning:
            "border-warn-200 bg-warn-50 text-warn-800 dark:border-warn-800 dark:bg-warn-950 dark:text-warn-200",
          info: "border-border bg-card text-card-foreground dark:border-border dark:bg-card dark:text-card-foreground",
          actionButton: "bg-primary text-primary-foreground hover:bg-primary/90",
          cancelButton: "border-border bg-card text-card-foreground hover:bg-muted",
          closeButton: "border-border bg-card text-muted-foreground hover:text-foreground",
        },
      }}
    />
  );
}
