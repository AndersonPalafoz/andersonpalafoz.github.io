"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  looksPortuguese,
  normalizeWord,
  PORTUGUESE_WORD_MESSAGE,
  type WordLookup,
} from "@/lib/word-lookup";
import {
  loadVocabulary,
  storeVocabulary,
  syncVocabularyWithServer,
  upsertVocabulary,
  vocabularyNoteLine,
} from "@/lib/vocabulary";

type LookupState =
  | { status: "idle" }
  | { status: "loading"; word: string }
  | { status: "error"; word: string; message: string }
  | { status: "done"; result: WordLookup; sentence?: string };

/** Palavra e frase sob o toque/clique, sem cada palavra virar botão. */
function wordAtPoint(
  event: MouseEvent<HTMLElement>,
): { word: string | null; raw: string; sentence?: string } {
  const selection = window.getSelection()?.toString().trim();
  if (selection) {
    return { word: normalizeWord(selection), raw: selection };
  }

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
  if (!node || node.nodeType !== Node.TEXT_NODE) return { word: null, raw: "" };
  const text = node.textContent ?? "";
  let start = offset;
  let end = offset;
  while (start > 0 && /[A-Za-zÀ-ÿ'-]/.test(text[start - 1])) start -= 1;
  while (end < text.length && /[A-Za-zÀ-ÿ'-]/.test(text[end])) end += 1;
  const raw = text.slice(start, end);
  // Frase curta ao redor (só p/ sentido principal e vocabulário salvo).
  const sentenceStart = Math.max(
    text.lastIndexOf(".", start),
    text.lastIndexOf("!", start),
    text.lastIndexOf("?", start),
    text.lastIndexOf("\n", start),
  );
  const sentenceEndCandidates = [".", "!", "?", "\n"]
    .map((mark) => text.indexOf(mark, end))
    .filter((index) => index >= 0);
  const sentenceEnd = sentenceEndCandidates.length
    ? Math.min(...sentenceEndCandidates) + 1
    : text.length;
  const sentence = text.slice(sentenceStart + 1, sentenceEnd).trim().slice(0, 200);
  return { word: normalizeWord(raw), raw, sentence: sentence || undefined };
}

function speak(word: string, lang: "en-US" | "en-GB", rate: number, audioUrl?: string) {
  const fallback = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = lang;
    utterance.rate = rate;
    const voice = window.speechSynthesis
      .getVoices()
      .find((item) => item.lang.replace("_", "-").toLowerCase() === lang.toLowerCase());
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  };
  // Áudio do dicionário só no sotaque/velocidade padrão; senão, voz do aparelho.
  if (!audioUrl || lang !== "en-US" || rate !== 1) {
    fallback();
    return;
  }
  const audio = new Audio(audioUrl);
  audio.play().catch(fallback);
}

/**
 * Palavra clicável (blog, aula, atividade, reading): toque numa palavra
 * em inglês e veja PT curto, sentido principal, pronúncia US/UK e salve
 * no vocabulário. Palavra em português é ignorada com mensagem gentil,
 * sem consulta. Só a palavra sai para as fontes; a frase curta vai só
 * ao nosso servidor p/ escolher o sentido. Foco retorna ao fechar.
 */
export function WordLookup({
  children,
  compact = false,
  onSaveVocabulary,
}: {
  children: ReactNode;
  /** Sem caixa de busca (descrição de atividade, reading): só toque + painel. */
  compact?: boolean;
  /** Ex.: anexar à anotação existente da aula. Recebe a linha pronta. */
  onSaveVocabulary?: (noteLine: string) => void | Promise<void>;
}) {
  const [state, setState] = useState<LookupState>({ status: "idle" });
  const [typed, setTyped] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [accent, setAccent] = useState<"en-US" | "en-GB">("en-US");
  const [slow, setSlow] = useState(false);
  const [savedWord, setSavedWord] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const inputId = useId();

  const lookup = useCallback(async (raw: string, sentence?: string) => {
    if (looksPortuguese(raw)) {
      setState({ status: "error", word: raw, message: PORTUGUESE_WORD_MESSAGE });
      return;
    }
    const word = normalizeWord(raw);
    if (!word) {
      setState({
        status: "error",
        word: raw,
        message: "Digite ou toque numa palavra em inglês.",
      });
      return;
    }
    setShowMore(false);
    setSavedWord(null);
    setState({ status: "loading", word });
    try {
      const context = sentence ? `&context=${encodeURIComponent(sentence)}` : "";
      const res = await fetch(`/api/dictionary?word=${encodeURIComponent(word)}${context}`);
      const data = (await res.json()) as WordLookup & { error?: string };
      if (!res.ok) {
        setState({
          status: "error",
          word,
          message: data.error ?? "Não encontrei essa palavra.",
        });
        return;
      }
      setState({ status: "done", result: data, sentence });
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
    if (target.closest("a, button, input, textarea, select, label")) return;
    const { word, raw, sentence } = wordAtPoint(event);
    if (!raw) return;
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (looksPortuguese(raw)) {
      setState({ status: "error", word: raw, message: PORTUGUESE_WORD_MESSAGE });
      return;
    }
    if (word) void lookup(word, sentence);
  };

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    returnFocusRef.current = inputRef.current;
    void lookup(typed);
  };

  const close = useCallback(() => {
    setState({ status: "idle" });
    // Foco volta para onde o aluno estava (campo de busca ou texto).
    const target = returnFocusRef.current ?? inputRef.current;
    target?.focus?.();
  }, []);

  const open = state.status !== "idle";
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  const result = state.status === "done" ? state.result : null;
  const sentence = state.status === "done" ? state.sentence : undefined;
  const mainMeaning = result?.meanings[0];
  const mainDefinition = mainMeaning?.definitions[0];
  const hasMore =
    (result?.meanings.length ?? 0) > 1 ||
    (mainMeaning?.definitions.length ?? 0) > 1 ||
    (result?.synonyms.length ?? 0) > 0 ||
    (result?.antonyms.length ?? 0) > 0;

  const saveVocabulary = async () => {
    if (!result) return;
    const item = {
      word: result.word,
      translationPt: result.translationPt,
      definition: mainDefinition?.definition,
      sentence,
    };
    const next = upsertVocabulary(loadVocabulary(), item);
    storeVocabulary(next);
    setSavedWord(result.word);
    // Conta no servidor quando responder; aparelho é a reserva.
    void syncVocabularyWithServer(next).then((merged) => {
      if (merged) storeVocabulary(merged);
    });
    await onSaveVocabulary?.(vocabularyNoteLine(item));
  };

  return (
    <div>
      {!compact && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border-2 border-[#0B1F3A]/20 bg-[#F4F6FA] p-4 dark:border-white/25 dark:bg-white/5">
          <p className="min-w-0 flex-1 text-base leading-relaxed">
            <strong>Palavra clicável:</strong> toque numa palavra em inglês do
            texto para ver significado em português, pronúncia e salvar no
            seu vocabulário.
          </p>
          <form onSubmit={onSearch} className="flex gap-2">
            <label className="sr-only" htmlFor={inputId}>
              Buscar palavra em inglês
            </label>
            <input
              id={inputId}
              ref={inputRef}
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
      )}

      <div onClick={onTextClick}>{children}</div>

      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Significado da palavra"
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[58vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border-t-4 border-[#B5121B] bg-white p-5 text-[#14213D] shadow-2xl dark:bg-[#0B1F3A] dark:text-white sm:inset-x-4 sm:bottom-4 sm:max-h-[72vh] sm:rounded-2xl sm:border-2 sm:border-[#B5121B]"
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
                <p className="text-2xl font-black italic" lang="en">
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
              onClick={close}
              aria-label="Fechar significado"
              className="min-h-11 min-w-11 shrink-0 rounded-lg border-2 border-current text-base font-bold"
            >
              ✕
            </button>
          </div>

          {result && (
            <div className="mt-3 space-y-4 text-base leading-relaxed">
              {result.translationPt && (
                <p className="text-lg">
                  <strong>Em português:</strong> {result.translationPt}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    speak(result.word, accent, slow ? 0.7 : 1, result.audioUrl)
                  }
                  className="min-h-11 rounded-lg bg-[#B5121B] px-4 text-base font-bold text-white"
                >
                  🔊 Ouvir ({accent === "en-US" ? "americano" : "britânico"}
                  {slow ? ", devagar" : ""})
                </button>
                <button
                  type="button"
                  aria-pressed={accent === "en-GB"}
                  onClick={() => setAccent(accent === "en-US" ? "en-GB" : "en-US")}
                  className="min-h-11 rounded-lg border-2 border-current px-3 text-base font-bold"
                >
                  Sotaque: {accent === "en-US" ? "US" : "UK"}
                </button>
                <button
                  type="button"
                  aria-pressed={slow}
                  onClick={() => setSlow(!slow)}
                  className="min-h-11 rounded-lg border-2 border-current px-3 text-base font-bold"
                >
                  {slow ? "Velocidade normal" : "Ouvir devagar"}
                </button>
                <button
                  type="button"
                  onClick={() => void saveVocabulary()}
                  className="min-h-11 rounded-lg border-2 border-[#B5121B] px-4 text-base font-bold text-[#B5121B] dark:border-[#FCA5A5] dark:text-[#FCA5A5]"
                >
                  {savedWord === result.word
                    ? "✓ Salvo no vocabulário"
                    : "Salvar no vocabulário"}
                </button>
              </div>
              {result.audioUrl && (
                <p className="text-base opacity-80">
                  Pronúncia gravada: Free Dictionary API (dados do
                  Wiktionary) — o áudio vem da fonte, sem baixar o arquivo.
                </p>
              )}
              {savedWord === result.word && (
                <p aria-live="polite">
                  Salvo neste aparelho para revisar hoje, amanhã e na semana.
                  Veja em Minhas anotações.
                </p>
              )}

              {mainMeaning && mainDefinition && (
                <section lang="en">
                  <h3 className="text-base font-black uppercase tracking-wide text-[#B5121B] dark:text-[#FCA5A5]">
                    {mainMeaning.partOfSpeech}
                  </h3>
                  <p className="mt-1">{mainDefinition.definition}</p>
                  {mainDefinition.example && (
                    <p className="italic">“{mainDefinition.example}”</p>
                  )}
                </section>
              )}
              {!mainMeaning && !result.translationPt && (
                <p>
                  Sem definição agora — a fonte do dicionário pode estar fora
                  do ar. A pronúncia e os sinônimos abaixo continuam valendo.
                </p>
              )}

              {hasMore && (
                <button
                  type="button"
                  aria-expanded={showMore}
                  onClick={() => setShowMore(!showMore)}
                  className="min-h-11 rounded-lg border-2 border-current px-4 text-base font-bold"
                >
                  {showMore ? "Mostrar menos" : "Ver mais sentidos e sinônimos"}
                </button>
              )}

              {showMore && (
                <>
                  {result.meanings.map((meaning) => (
                    <section key={meaning.partOfSpeech} lang="en">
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
                      <div className="mt-2 flex flex-wrap gap-2" lang="en">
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
                    <p lang="en">
                      <strong>Antônimos:</strong> {result.antonyms.join(", ")}
                    </p>
                  )}
                </>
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
