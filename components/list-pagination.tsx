'use client';

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Paginação única das listas internas (admin/professor/aluno).
 * Padrão já usado em usuários/cupons/atividades: Anterior/Próxima com
 * alvo de toque ≥44px, "Página X de Y" e faixa mostrada. Só aparece
 * quando há mais de uma página — lista curta não ganha ruído.
 */
export function useListPagination<T>(items: T[], pageSize = 20, resetDeps: unknown[] = []) {
  const [page, setPage] = useState(1);
  const [seenResetDeps, setSeenResetDeps] = useState(resetDeps);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));

  // Filtro/busca mudou: volta para a primeira página para não cair
  // numa página vazia além do fim da lista filtrada.
  if (resetDeps.length !== seenResetDeps.length || resetDeps.some((dep, index) => !Object.is(dep, seenResetDeps[index]))) {
    setSeenResetDeps(resetDeps);
    setPage(1);
  }
  const safePage = Math.min(page, totalPages);

  const pageItems = useMemo(
    () => items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize],
  );

  return { pageItems, page: safePage, setPage, totalPages, total: items.length, pageSize };
}

interface ListPaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  /** Nome dos itens no plural, ex.: "aulas", "tópicos". */
  itemLabel: string;
}

export function ListPagination({ page, totalPages, total, pageSize, onPageChange, itemLabel }: ListPaginationProps) {
  if (totalPages <= 1) return null;
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const buttonClass =
    "inline-flex min-h-11 items-center gap-1 rounded-lg border-2 border-[#0B1F3A] px-4 text-base font-bold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[#0B1F3A] dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A] dark:disabled:hover:bg-transparent dark:disabled:hover:text-[#9DB8DD]";

  return (
    <nav aria-label={`Paginação de ${itemLabel}`} className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
      <button type="button" className={buttonClass} disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label={`Página anterior de ${itemLabel}`}>
        <ChevronLeft size={18} aria-hidden="true" /> Anterior
      </button>
      <p className="text-center text-base text-muted-foreground" aria-live="polite">
        Página <strong className="text-foreground">{page}</strong> de {totalPages}
        <span className="block text-base sm:inline"> · mostrando {from}–{to} de {total} {itemLabel}</span>
      </p>
      <button type="button" className={buttonClass} disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label={`Próxima página de ${itemLabel}`}>
        Próxima <ChevronRight size={18} aria-hidden="true" />
      </button>
    </nav>
  );
}
