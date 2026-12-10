"use client";

import { Toaster } from "sonner";

/**
 * Toasts nas cores da identidade: vermelho da marca para erro, verde-sálvia
 * para sucesso, âmbar para aviso e azul só para informação (semântico).
 */
export function ToastProvider() {
  return (
    <Toaster
      position="top-right"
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
          info: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF] dark:border-[#1E3A8A] dark:bg-[#172554] dark:text-[#BFDBFE]",
          actionButton: "bg-primary text-primary-foreground hover:bg-primary/90",
          cancelButton: "border-border bg-card text-card-foreground hover:bg-muted",
          closeButton: "border-border bg-card text-muted-foreground hover:text-foreground",
        },
      }}
    />
  );
}
