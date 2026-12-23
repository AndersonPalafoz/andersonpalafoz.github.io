import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  /** Texto curto em pílula acima do título (ex.: "Cursos"). */
  kicker?: string;
  /** Título da página (h1). */
  title: ReactNode;
  /** Linha de apresentação abaixo do título. */
  lede?: ReactNode;
  /** Ações à direita (botões, links). */
  actions?: ReactNode;
  className?: string;
}

/**
 * Cabeçalho padrão de página: kicker + título + lede + ações.
 * Usa as classes utilitárias da identidade (.section-kicker) e a hierarquia
 * tipográfica global (h1 48px/800, com redução no mobile).
 */
export function PageHeader({ kicker, title, lede, actions, className }: PageHeaderProps) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-6", className)}>
      <div className="min-w-0 max-w-3xl">
        {kicker ? <span className="section-kicker">{kicker}</span> : null}
        <h1 className={cn(kicker && "mt-4")}>{title}</h1>
        {lede ? <p className="mt-3 max-w-2xl text-base leading-7 sm:text-lg">{lede}</p> : null}
      </div>
      {actions ? <div className="flex w-full min-w-0 flex-wrap items-center gap-3 sm:w-auto">{actions}</div> : null}
    </header>
  );
}
