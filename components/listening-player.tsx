"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Repeat, RotateCcw, Rewind, FastForward } from "lucide-react";

const SPEEDS = [0.5, 0.75, 1, 1.25] as const;

function formatSeconds(total: number) {
  if (!Number.isFinite(total) || total < 0) return "0:00";
  return `${Math.floor(total / 60)}:${String(Math.floor(total % 60)).padStart(2, "0")}`;
}

const controlButtonClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border-2 border-border bg-card px-3 py-2 text-base font-black text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 disabled:opacity-50";
const activeButtonClass =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border-2 border-[#B5121B] bg-[#B5121B] px-3 py-2 text-base font-black text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2 disabled:opacity-50";

interface ListeningPlayerProps {
  audioUrl: string | null;
  /** Texto para a voz do computador quando não há áudio gravado. */
  ttsText?: string | null;
  title: string;
  /** Renova a URL assinada expirada e devolve a nova (ou null). */
  onRenew?: () => Promise<string | null>;
}

/**
 * Player de Listening: velocidade, voltar/avançar 5s, repetir, loop (inteiro
 * ou trecho marcado), contador de repetições e erro visível com nova
 * tentativa. Sem áudio gravado, usa a voz do computador — sempre rotulada
 * como tal, nunca como voz do professor.
 */
export function ListeningPlayer({ audioUrl, ttsText, title, onRenew }: ListeningPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [src, setSrc] = useState(audioUrl);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loop, setLoop] = useState(false);
  const [loopStart, setLoopStart] = useState<number | null>(null);
  const [loopEnd, setLoopEnd] = useState<number | null>(null);
  const [plays, setPlays] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [useTts, setUseTts] = useState(!audioUrl && Boolean(ttsText));
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const loadedAtRef = useRef(0);
  const retriedRef = useRef(false);

  const [propAudioUrl, setPropAudioUrl] = useState(audioUrl);
  if (audioUrl !== propAudioUrl) {
    setPropAudioUrl(audioUrl);
    setSrc(audioUrl);
    setUseTts(!audioUrl && Boolean(ttsText));
  }

  useEffect(() => {
    loadedAtRef.current = Date.now();
    retriedRef.current = false;
  }, [audioUrl]);

  useEffect(() => () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const renew = async (): Promise<boolean> => {
    if (!onRenew) return false;
    try {
      const fresh = await onRenew();
      if (fresh && fresh !== src) {
        setSrc(fresh);
        loadedAtRef.current = Date.now();
        setError(null);
        return true;
      }
    } catch {
      // erro visível é definido por quem chamou
    }
    return false;
  };

  const playAudio = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    // URL assinada velha (>4 min) renova antes de tocar.
    if (onRenew && Date.now() - loadedAtRef.current > 4 * 60 * 1000) {
      const position = audio.currentTime;
      setLoading(true);
      const ok = await renew();
      setLoading(false);
      if (!ok) {
        setError("Não foi possível renovar o link do áudio. Recarregue a página e tente de novo.");
        return;
      }
      const resume = () => {
        audio.currentTime = position;
        audio.playbackRate = speed;
        void audio.play().catch(() => undefined);
        audio.removeEventListener("loadedmetadata", resume);
      };
      audio.addEventListener("loadedmetadata", resume);
      return;
    }
    audio.playbackRate = speed;
    try {
      await audio.play();
    } catch {
      setError("Não foi possível tocar o áudio agora. Toque em tentar de novo.");
    }
  };

  const seek = (delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.min(Math.max(0, audio.currentTime + delta), duration || audio.currentTime + delta);
    setCurrentTime(audio.currentTime);
  };

  const repeatFromStart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = loopStart ?? 0;
    void playAudio();
  };

  const speakTts = () => {
    if (!ttsText || !("speechSynthesis" in window)) {
      setError("Este aparelho não oferece voz do computador. Avise o professor para vincular o áudio gravado.");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(ttsText);
    utterance.lang = "en-US";
    utterance.rate = speed;
    utterance.onend = () => setTtsPlaying(false);
    utterance.onerror = () => {
      setTtsPlaying(false);
      setError("A voz do computador falhou neste aparelho. Tente de novo.");
    };
    setPlays((count) => count + 1);
    setTtsPlaying(true);
    window.speechSynthesis.speak(utterance);
  };

  const stopTts = () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setTtsPlaying(false);
  };

  if (!src && !ttsText) {
    return (
      <p className="rounded-lg border border-dashed border-border bg-card/70 px-4 py-3 text-base leading-6 text-muted-foreground">
        O áudio de listening ainda não foi vinculado a esta aula.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {useTts ? (
        <div className="space-y-3">
          <p className="rounded-lg border border-warn-300 bg-warn-50 px-4 py-3 text-base font-semibold leading-6 text-warn-900 dark:border-warn-900/60 dark:bg-warn-950/30 dark:text-warn-200">
            Voz do computador (não é a voz do professor): este listening ainda não tem áudio gravado,
            então o aparelho lê o texto em inglês.
          </p>
          <div className="flex flex-wrap gap-2">
            {ttsPlaying ? (
              <button type="button" onClick={stopTts} className={activeButtonClass}>
                <Pause size={18} aria-hidden="true" /> Parar
              </button>
            ) : (
              <button type="button" onClick={speakTts} className={activeButtonClass} aria-label={`Ouvir ${title} com a voz do computador`}>
                <Play size={18} aria-hidden="true" /> Ouvir
              </button>
            )}
            <button type="button" onClick={speakTts} className={controlButtonClass}>
              <RotateCcw size={18} aria-hidden="true" /> Repetir
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <audio
            ref={audioRef}
            preload="metadata"
            src={src ?? undefined}
            aria-label={title}
            onPlay={() => {
              setPlaying(true);
              setPlays((count) => count + 1);
            }}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={(event) => {
              setDuration(event.currentTarget.duration || 0);
              setLoading(false);
            }}
            onWaiting={() => setLoading(true)}
            onCanPlay={() => setLoading(false)}
            onTimeUpdate={(event) => {
              const time = event.currentTarget.currentTime;
              setCurrentTime(time);
              if (loop && loopStart !== null && loopEnd !== null && loopEnd > loopStart && time >= loopEnd) {
                event.currentTarget.currentTime = loopStart;
              }
            }}
            onEnded={() => {
              setPlaying(false);
              if (loop && loopStart === null) {
                const audio = audioRef.current;
                if (audio) {
                  audio.currentTime = 0;
                  void audio.play().catch(() => undefined);
                }
              }
            }}
            onError={() => {
              setLoading(false);
              if (!retriedRef.current) {
                retriedRef.current = true;
                void renew().then((ok) => {
                  if (!ok) {
                    setError("Não foi possível carregar o áudio (o link pode ter expirado). Toque em tentar de novo ou recarregue a página.");
                    if (ttsText) setUseTts(true);
                  }
                });
              } else {
                setError("Não foi possível carregar o áudio. Toque em tentar de novo ou recarregue a página.");
                if (ttsText) setUseTts(true);
              }
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            {playing ? (
              <button type="button" onClick={() => audioRef.current?.pause()} className={activeButtonClass}>
                <Pause size={18} aria-hidden="true" /> Pausar
              </button>
            ) : (
              <button type="button" onClick={() => void playAudio()} className={activeButtonClass} aria-label={`Ouvir ${title}`}>
                <Play size={18} aria-hidden="true" /> {loading ? "Carregando…" : "Ouvir"}
              </button>
            )}
            <button type="button" onClick={() => seek(-5)} className={controlButtonClass} aria-label="Voltar 5 segundos">
              <Rewind size={18} aria-hidden="true" /> 5s
            </button>
            <button type="button" onClick={() => seek(5)} className={controlButtonClass} aria-label="Avançar 5 segundos">
              5s <FastForward size={18} aria-hidden="true" />
            </button>
            <button type="button" onClick={repeatFromStart} className={controlButtonClass}>
              <RotateCcw size={18} aria-hidden="true" /> Repetir
            </button>
            <button
              type="button"
              onClick={() => setLoop((value) => !value)}
              aria-pressed={loop}
              className={loop ? activeButtonClass : controlButtonClass}
            >
              <Repeat size={18} aria-hidden="true" /> Loop
            </button>
          </div>
          <p aria-live="polite" className="text-base font-semibold text-foreground">
            {formatSeconds(currentTime)} / {formatSeconds(duration)}
            {plays > 0 && <> · você ouviu {plays} {plays === 1 ? "vez" : "vezes"}</>}
          </p>
          {loop && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setLoopStart(currentTime)} className={controlButtonClass}>
                Marcar início do trecho{loopStart !== null ? ` (${formatSeconds(loopStart)})` : ""}
              </button>
              <button type="button" onClick={() => setLoopEnd(currentTime)} className={controlButtonClass}>
                Marcar fim do trecho{loopEnd !== null ? ` (${formatSeconds(loopEnd)})` : ""}
              </button>
              {(loopStart !== null || loopEnd !== null) && (
                <button
                  type="button"
                  onClick={() => { setLoopStart(null); setLoopEnd(null); }}
                  className={controlButtonClass}
                >
                  Limpar trecho
                </button>
              )}
              <span className="text-base text-muted-foreground">
                {loopStart !== null && loopEnd !== null && loopEnd > loopStart
                  ? "O trecho marcado repete sozinho."
                  : "Sem trecho marcado, o áudio inteiro repete."}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Velocidade do áudio">
        <span className="text-base font-bold text-foreground">Velocidade:</span>
        {SPEEDS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={speed === value}
            onClick={() => {
              setSpeed(value);
              if (audioRef.current) audioRef.current.playbackRate = value;
            }}
            className={speed === value ? activeButtonClass : controlButtonClass}
          >
            {String(value).replace(".", ",")}x
          </button>
        ))}
        {useTts && plays > 0 && (
          <span aria-live="polite" className="text-base font-semibold text-foreground">
            Você ouviu {plays} {plays === 1 ? "vez" : "vezes"}
          </span>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-warn-300 bg-warn-50 px-4 py-3 text-base font-semibold leading-6 text-warn-900 dark:border-warn-900/60 dark:bg-warn-950/30 dark:text-warn-200">
          {error}
        </p>
      )}
    </div>
  );
}
