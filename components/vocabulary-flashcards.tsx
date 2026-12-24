"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import {
  deleteVocabularyOnServer,
  dueLabel,
  dueVocabulary,
  editVocabulary,
  exportVocabulary,
  loadVocabulary,
  removeVocabulary,
  reviewVocabulary,
  storeVocabulary,
  syncVocabularyWithServer,
  type VocabularyItem,
} from "@/lib/vocabulary";

/**
 * Vocabulário salvo pela palavra clicável + flashcard de revisão
 * simples: hoje → amanhã → semana. A lista sincroniza com a conta no
 * servidor; o aparelho guarda reserva para funcionar sem rede e
 * enquanto a tabela do servidor não é ativada.
 */
export function VocabularyFlashcards() {
  const [items, setItems] = useState<VocabularyItem[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [synced, setSynced] = useState(false);
  const [editingWord, setEditingWord] = useState<string | null>(null);
  const [editTranslation, setEditTranslation] = useState("");
  const [editDefinition, setEditDefinition] = useState("");

  useEffect(() => {
    // Reserva do aparelho primeiro (tela imediata), servidor depois:
    // junta as duas listas sem perder palavra de nenhum aparelho.
    const local = loadVocabulary();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(local);
    let cancelled = false;
    void syncVocabularyWithServer(local).then((merged) => {
      if (cancelled || !merged) return;
      setItems(merged);
      storeVocabulary(merged);
      setSynced(true);
    });
    return () => { cancelled = true; };
  }, []);

  const due = useMemo(() => dueVocabulary(items), [items]);
  const current = due[0];

  const update = (next: VocabularyItem[], removedWords: string[] = []) => {
    setItems(next);
    storeVocabulary(next);
    setRevealed(false);
    void syncVocabularyWithServer(next, removedWords).then((merged) => {
      if (!merged) return;
      setItems(merged);
      storeVocabulary(merged);
      setSynced(true);
    });
  };

  const removeWord = (word: string) => {
    void deleteVocabularyOnServer(word);
    update(removeVocabulary(items, word), [word]);
  };

  const startEdit = (item: VocabularyItem) => {
    setEditingWord(item.word);
    setEditTranslation(item.translationPt ?? "");
    setEditDefinition(item.definition ?? "");
  };

  const saveEdit = () => {
    if (!editingWord) return;
    update(editVocabulary(items, editingWord, { translationPt: editTranslation, definition: editDefinition }));
    setEditingWord(null);
  };

  const exportList = () => {
    const blob = new Blob([exportVocabulary(items)], {
      type: "text/tab-separated-values;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "meu-vocabulario.tsv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  if (items.length === 0) {
    return (
      <section
        aria-labelledby="vocabulario-title"
        className="rounded-lg border border-border bg-white p-5 dark:bg-card"
      >
        <h2 id="vocabulario-title" className="text-lg font-black">
          Meu vocabulário
        </h2>
        <p className="mt-2 text-base leading-6 text-muted-foreground">
          Toque numa palavra em inglês numa aula, atividade ou artigo e use
          “Salvar no vocabulário”. As palavras ficam na sua conta para
          revisar hoje, amanhã e na semana — e dá para exportar a lista.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="vocabulario-title"
      className="space-y-4 rounded-lg border border-border bg-white p-5 dark:bg-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="vocabulario-title" className="text-lg font-black">
          Meu vocabulário ({items.length})
        </h2>
        <button
          type="button"
          onClick={exportList}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-base font-bold"
        >
          <Download size={16} aria-hidden="true" /> Exportar lista
        </button>
      </div>
      <p className="text-base text-muted-foreground" aria-live="polite">
        {due.length > 0
          ? due.length === 1 ? "1 palavra para revisar hoje." : `${due.length} palavras para revisar hoje.`
          : "Nenhuma revisão para hoje. Volte amanhã."}{" "}
        {synced
          ? "Lista sincronizada com a sua conta; na aula, salvar também anexa à sua anotação da aula."
          : "Lista guardada neste aparelho; sincroniza com a sua conta quando o servidor responder. Na aula, salvar também anexa à sua anotação da aula."}
      </p>

      {current && (
        <div className="rounded-xl border-2 border-[#0B1F3A]/20 p-5 dark:border-white/25">
          <p className="text-base font-bold uppercase tracking-wide text-primary">
            Flashcard
          </p>
          <p className="mt-2 text-3xl font-black italic" lang="en">
            {current.word}
          </p>
          {current.sentence && (
            <p className="mt-2 text-base italic text-muted-foreground" lang="en">
              “{current.sentence}”
            </p>
          )}
          {revealed ? (
            <div className="mt-3 space-y-2 text-base leading-6" aria-live="polite">
              {current.translationPt && (
                <p>
                  <strong>Em português:</strong> {current.translationPt}
                </p>
              )}
              {current.definition && <p lang="en">{current.definition}</p>}
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => update(reviewVocabulary(items, current.word, false))}
                  className="min-h-11 rounded-lg border-2 border-current px-4 text-base font-bold"
                >
                  Ainda não — revisar amanhã
                </button>
                <button
                  type="button"
                  onClick={() => update(reviewVocabulary(items, current.word, true))}
                  className="min-h-11 rounded-lg bg-[#B5121B] px-4 text-base font-bold text-white"
                >
                  Já sei — revisar na semana
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="mt-4 min-h-11 rounded-lg bg-[#B5121B] px-5 text-base font-bold text-white"
            >
              Mostrar significado
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        aria-expanded={showAll}
        onClick={() => setShowAll(!showAll)}
        className="min-h-11 rounded-lg border-2 border-current px-4 text-base font-bold"
      >
        {showAll ? "Esconder lista" : "Ver todas as palavras"}
      </button>
      {showAll && (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.word}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/60 p-3 text-base dark:bg-background/60"
            >
              <span className="min-w-0">
                <strong lang="en">{item.word}</strong>
                {item.translationPt ? ` = ${item.translationPt}` : ""}{" "}
                <span className="text-muted-foreground">({dueLabel(item)})</span>
              </span>
              <span className="flex shrink-0 gap-2">
                <button
                  type="button"
                  aria-label={`Editar ${item.word}`}
                  onClick={() => startEdit(item)}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-current px-3 text-base font-bold"
                >
                  Editar
                </button>
                <button
                  type="button"
                  aria-label={`Remover ${item.word} do vocabulário`}
                  onClick={() => removeWord(item.word)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border-2 border-[#8F0E15] text-[#8F0E15] dark:border-[#EF9E9E] dark:text-[#EF9E9E]"
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </span>
              {editingWord === item.word && (
                <span className="w-full space-y-2">
                  <label className="block text-base font-bold" htmlFor={`vocab-pt-${item.word}`}>Em português</label>
                  <input id={`vocab-pt-${item.word}`} value={editTranslation} onChange={(event) => setEditTranslation(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2 text-base dark:bg-card" />
                  <label className="block text-base font-bold" htmlFor={`vocab-def-${item.word}`}>Definição</label>
                  <input id={`vocab-def-${item.word}`} value={editDefinition} onChange={(event) => setEditDefinition(event.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2 text-base dark:bg-card" />
                  <span className="flex flex-wrap gap-2">
                    <button type="button" onClick={saveEdit} className="min-h-11 rounded-lg bg-[#B5121B] px-4 text-base font-bold text-white">Salvar palavra</button>
                    <button type="button" onClick={() => setEditingWord(null)} className="min-h-11 rounded-lg border-2 border-current px-4 text-base font-bold">Cancelar</button>
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default VocabularyFlashcards;
