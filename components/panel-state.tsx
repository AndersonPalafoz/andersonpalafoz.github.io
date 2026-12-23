import type { ReactNode } from "react";
import { Inbox, TriangleAlert } from "lucide-react";

/**
 * Estado vazio/erro padrão das áreas internas: mesma caixa, fonte ≥16px,
 * ação opcional (tentar de novo, ir para outra tela). Usar em vez de cada
 * página inventar o próprio cartão arredondado com texto miúdo.
 */
export function PanelEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <section className="empty-state p-6 text-center sm:p-10">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-[#0B1F3A] text-white shadow-[4px_4px_0_rgba(181,18,27,0.35)] dark:bg-[#12325E]"><Inbox aria-hidden="true" size={28} /></span>
      <h2 className="mt-4 text-lg font-black text-foreground">{title}</h2>
      {description ? (
        <p className="mx-auto mt-2 max-w-lg text-base leading-6 text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </section>
  );
}

export function PanelErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <section
      role="alert"
      className="flex flex-col gap-4 rounded-lg border border-warn-200 shadow-[inset_4px_0_0_#92400E,6px_6px_0_rgba(146,64,14,0.14)] bg-warn-50 p-6 text-base text-warn-900 dark:border-warn-900/60 dark:bg-warn-950/20 dark:text-warn-200 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2">
        <TriangleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={20} />
        {message}
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 shrink-0 rounded-md border border-warn-300 px-4 font-bold transition hover:bg-warn-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warn-600 focus-visible:ring-offset-2 dark:border-warn-800 dark:hover:bg-warn-900/40"
        >
          Tentar novamente
        </button>
      ) : null}
    </section>
  );
}
