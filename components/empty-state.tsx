import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  /** Ícone (lucide) exibido no medalhão vermelho suave. */
  icon?: ReactNode;
  /** Título do estado vazio. */
  title: ReactNode;
  /** Texto de apoio. */
  description?: ReactNode;
  /** Ação principal (botão ou link). */
  action?: ReactNode;
  className?: string;
}

/**
 * Estado vazio padrão: ícone + título + texto + CTA, sobre a classe
 * utilitária .empty-state da identidade (borda tracejada, fundo com
 * gradiente vermelho suave).
 */
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("empty-state min-w-0 px-4 py-8 sm:p-10", className)}>
      {icon ? (
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary dark:text-brand-300">
          {icon}
        </div>
      ) : null}
      <h2 className="mt-4 break-words text-xl font-black leading-snug text-foreground">{title}</h2>
      {description ? <p className="mx-auto mt-2 max-w-md break-words text-base leading-6 text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-6 flex justify-center [&>*]:min-h-11 [&>*]:max-w-full">{action}</div> : null}
    </div>
  );
}
