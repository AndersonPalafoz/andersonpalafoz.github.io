"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { normalizeWord, type WordLookup } from "@/lib/word-lookup";

type LookupState =
  | { status: "idle" }
  | { status: "loading"; word: string }
  | { status: "error"; word: string; message: string }
  | { status: "done"; result: WordLookup };

/** Palavra sob o toque/clique, sem depender de cada palavra virar botão. */
function wordAtPoint(event: MouseEvent<HTMLElement>): string | null {
  const selection = window.getSelection()?.toString().trim();
  const fromSelection = selection ? normalizeWord(selection) : null;
  if (fromSelection) return fromSelection;

  const doc = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
    caretPositionFromPoint?: (
      x: number,
      y: number,
    ) => { offsetNode: Node; offset: number } | null;
  };
  let node: Node | null = null;
  let offset = 0;
  const range = doc.caretRangeFromPoint?.(event.clientX, event.clientY);
  if (range) {
    node = range.startContainer;
    offset = range.startOffset;
  } else {
    const position = doc.caretPositionFromPoint?.(event.clientX, event.clientY);
    if (position) {
      node = position.offsetNode;
      offset = position.offset;
    }
  }
  if (!node || node.nodeType !== Node.TEXT_NODE) return null;
  const text = node.textContent ?? "";
  let start = offset;
  let end = offset;
  while (start > 0 && /[A-Za-z'-]/.test(text[start - 1])) start -= 1;
  while (end < text.length && /[A-Za-z'-]/.test(text[end])) end += 1;
  return normalizeWord(text.slice(start, end));
}

function speak(word: string, audioUrl?: string) {
  const fallback = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };
  if (!audioUrl) {
    fallback();
    return;
  }
  const audio = new Audio(audioUrl);
  audio.play().catch(fallback);
}

/**
 * Palavra clicável no texto do artigo: toque numa palavra em inglês e
 * veja definição, pronúncia e sinônimos. Quem usa teclado busca no campo.
 * Só a palavra consultada é enviada; nenhum texto do aluno sai da página.
 */
export function WordLookup({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LookupState>({ status: "idle" });
  const [typed, setTyped] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  const lookup = useCallback(async (raw: string) => {
    const word = normalizeWord(raw);
    if (!word) {
      setState({
        status: "error",
        word: raw,
        message: "Digite ou toque numa palavra em inglês.",
      });
      return;
    }
    setState({ status: "loading", word });
    try {
      const res = await fetch(`/api/dictionary?word=${encodeURIComponent(word)}`);
      const data = (await res.json()) as WordLookup & { error?: string };
      if (!res.ok) {
        setState({
          status: "error",
          word,
          message: data.error ?? "Não encontrei essa palavra.",
        });
        return;
      }
      setState({ status: "done", result: data });
    } catch {
      setState({
        status: "error",
        word,
        message: "Sem conexão com o dicionário agora. Tente de novo em instantes.",
      });
    }
  }, []);

  const onTextClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("a, button, input, textarea, select")) return;
    const word = wordAtPoint(event);
    if (word) void lookup(word);
  };

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    void lookup(typed);
  };

  const open = state.status !== "idle";
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setState({ status: "idle" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const result = state.status === "done" ? state.result : null;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#0B1F3A]/20 bg-[#F4F6FA] p-4 dark:border-white/25 dark:bg-white/5">
        <p className="min-w-0 flex-1 text-base leading-relaxed">
          <strong>Palavra clicável:</strong> toque numa palavra em inglês do
          texto para ver significado, pronúncia e sinônimos.
        </p>
        <form onSubmit={onSearch} className="flex gap-2">
          <label className="sr-only" htmlFor="word-lookup-input">
            Buscar palavra em inglês
          </label>
          <input
            id="word-lookup-input"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder="word"
            autoComplete="off"
            className="min-h-11 w-36 rounded-lg border-2 border-[#0B1F3A]/30 bg-white px-3 text-base text-[#14213D] dark:border-white/40 dark:bg-[#0B1F3A] dark:text-white"
          />
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-[#B5121B] px-4 text-base font-bold text-white"
          >
            Buscar
          </button>
        </form>
      </div>

      <div onClick={onTextClick}>{children}</div>

      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Significado da palavra"
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[72vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border-t-4 border-[#B5121B] bg-white p-5 text-[#14213D] shadow-2xl dark:bg-[#0B1F3A] dark:text-white sm:inset-x-4 sm:bottom-4 sm:rounded-2xl sm:border-2 sm:border-[#B5121B]"
        >
          <div className="flex items-start justify-between gap-3">
            <div aria-live="polite" className="min-w-0">
              {state.status === "loading" && (
                <p className="text-base">Buscando “{state.word}”…</p>
              )}
              {state.status === "error" && (
                <p className="text-base">{state.message}</p>
              )}
              {result && (
                <p className="text-2xl font-black italic">
                  {result.word}
                  {result.phonetic && (
                    <span className="ml-3 text-base font-normal not-italic">
                      {result.phonetic}
                    </span>
                  )}
                </p>
              )}
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => setState({ status: "idle" })}
              aria-label="Fechar significado"
              className="min-h-11 min-w-11 shrink-0 rounded-lg border-2 border-current text-base font-bold"
            >
              ✕
            </button>
          </div>

          {result && (
            <div className="mt-3 space-y-4 text-base leading-relaxed">
              <button
                type="button"
                onClick={() => speak(result.word, result.audioUrl)}
                className="min-h-11 rounded-lg bg-[#B5121B] px-4 text-base font-bold text-white"
              >
                🔊 Ouvir pronúncia
              </button>

              {result.meanings.map((meaning) => (
                <section key={meaning.partOfSpeech}>
                  <h3 className="text-base font-black uppercase tracking-wide text-[#B5121B] dark:text-[#FCA5A5]">
                    {meaning.partOfSpeech}
                  </h3>
                  <ul className="mt-1 list-disc space-y-2 pl-6">
                    {meaning.definitions.map((definition) => (
                      <li key={definition.definition}>
                        {definition.definition}
                        {definition.example && (
                          <span className="block italic">
                            “{definition.example}”
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              {result.synonyms.length > 0 && (
                <section>
                  <h3 className="text-base font-black uppercase tracking-wide text-[#B5121B] dark:text-[#FCA5A5]">
                    Sinônimos
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {result.synonyms.map((synonym) => (
                      <button
                        key={synonym}
                        type="button"
                        onClick={() => void lookup(synonym)}
                        className="min-h-11 rounded-full border-2 border-[#0B1F3A]/30 px-4 text-base font-semibold dark:border-white/40"
                      >
                        {synonym}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {result.antonyms.length > 0 && (
                <p>
                  <strong>Antônimos:</strong> {result.antonyms.join(", ")}
                </p>
              )}

              <p className="border-t border-current/20 pt-3 text-base opacity-80">
                {result.credit}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default WordLookup;
