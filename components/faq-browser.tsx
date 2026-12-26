"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export type FaqItem = {
  question: string;
  answer: string;
  category: string;
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

export function FaqBrowser({ items }: { items: FaqItem[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const categories = useMemo(
    () => ["Todas", ...Array.from(new Set(items.map((item) => item.category)))],
    [items],
  );
  const filtered = useMemo(() => {
    const term = normalize(query.trim());
    return items.filter((item) => {
      const matchesCategory = category === "Todas" || item.category === category;
      const matchesQuery =
        !term || normalize(`${item.question} ${item.answer} ${item.category}`).includes(term);
      return matchesCategory && matchesQuery;
    });
  }, [category, items, query]);

  return (
    <div>
      <div className="filter-panel p-4 sm:p-5">
        <label htmlFor="faq-search" className="filter-label">Buscar uma dúvida</label>
        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-4 top-3.5 text-muted-foreground" size={19} aria-hidden="true" />
          <input
            id="faq-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Ex.: preço, presencial, certificado…"
            className="field-control h-12 pl-11 pr-4"
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Categorias de perguntas">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
              className="filter-chip"
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <p aria-live="polite" className="mt-6 text-base font-bold text-muted-foreground">
        {filtered.length} {filtered.length === 1 ? "resposta" : "respostas"}
      </p>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search size={24} aria-hidden="true" />}
          title="Nenhuma resposta encontrada"
          description="Tente outra palavra ou me chame no contato."
          action={
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => { setQuery(""); setCategory("Todas"); }}
                className="btn-primary inline-flex min-h-12 items-center justify-center"
              >
                Ver todas
              </button>
              <Link href="/contato" className="btn-secondary inline-flex min-h-12 items-center justify-center">
                Falar comigo
              </Link>
            </div>
          }
          className="mt-4 px-6 py-12 text-center"
        />
      ) : (
        <div className="mt-4 space-y-3">
          {filtered.map((item) => (
            <details
              key={item.question}
              className="group rounded-lg border border-border bg-card px-5 py-2 shadow-sm transition open:border-primary/30 sm:px-6"
            >
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 text-base font-bold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary/40 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0">
                  <span className="block text-base font-black uppercase tracking-[0.06em] text-primary dark:text-brand-300">
                    {item.category}
                  </span>
                  <span className="mt-1 block">{item.question}</span>
                </span>
                <span className="faq-summary-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary dark:text-brand-300" aria-hidden="true">
                  <ChevronDown size={20} />
                </span>
              </summary>
              <p className="max-w-3xl border-t border-border pb-4 pt-4 text-base leading-7 text-muted-foreground">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
