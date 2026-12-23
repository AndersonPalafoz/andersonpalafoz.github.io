"use client";

type Props = {
  page: number;
  totalPages: number;
  totalItems?: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  label?: string;
};

export function PaginationControls({ page, totalPages, totalItems, pageSize, onPageChange, label = "Paginação" }: Props) {
  if (totalPages <= 1) return null;
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = totalItems ? Math.min(safePage * pageSize, totalItems) : safePage * pageSize;
  const buttonClass = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-base font-bold text-foreground transition hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45";
  return (
    <nav aria-label={label} className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p aria-live="polite" className="text-base font-semibold text-muted-foreground">
        {totalItems ? `${start}–${end} de ${totalItems}` : `Página ${safePage} de ${totalPages}`}
      </p>
      <div className="flex items-center gap-2">
        <button type="button" className={buttonClass} disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)} aria-label="Página anterior">Anterior</button>
        <span aria-current="page" className="min-w-11 text-center text-base font-black text-foreground">{safePage}/{totalPages}</span>
        <button type="button" className={buttonClass} disabled={safePage >= totalPages} onClick={() => onPageChange(safePage + 1)} aria-label="Próxima página">Próxima</button>
      </div>
    </nav>
  );
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(page, 1), totalPages);
  return { pageItems: items.slice((safePage - 1) * pageSize, safePage * pageSize), safePage, totalPages };
}
