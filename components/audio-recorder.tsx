"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, RotateCcw, Square, Trash2 } from "lucide-react";
import { audioFileName, normalizeAudioMimeType } from "@/lib/audio-mime";

export const MAX_RECORDING_SECONDS = 180; // teto de 3 minutos

// Formatos que o servidor aceita, na ordem de preferência. Sem isto, alguns
// navegadores Android/WebView lançam erro ao criar o MediaRecorder com o
// formato padrão — e o aluno simplesmente "não consegue gravar".
const RECORDER_MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/ogg",
] as const;

export function pickRecorderMimeType(
  isTypeSupported: (mimeType: string) => boolean,
): string | undefined {
  return RECORDER_MIME_CANDIDATES.find((mimeType) => {
    try { return isTypeSupported(mimeType); } catch { return false; }
  });
}

function formatSeconds(total: number) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function microphoneErrorMessage(error: unknown): string {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "A gravação só funciona em conexão segura (https). Abra o site pelo endereço oficial e tente de novo — ou envie um arquivo de áudio abaixo.";
  }
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "O microfone não foi liberado. Toque no cadeado/ícone do navegador, permita o microfone para este site e tente de novo — ou envie um arquivo de áudio abaixo.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "Nenhum microfone foi encontrado neste aparelho. Conecte um microfone ou envie um arquivo de áudio abaixo.";
  }
  if (name === "NotReadableError" || name === "AbortError") {
    return "O microfone está ocupado por outro aplicativo. Feche o outro aplicativo e tente de novo — ou envie um arquivo de áudio abaixo.";
  }
  return "Não foi possível acessar o microfone. Tente de novo ou envie um arquivo de áudio abaixo.";
}

interface AudioRecorderProps {
  /** Recebe o arquivo da prévia (ou null ao descartar/regravar). Nada é enviado aqui. */
  onFileChange: (file: File | null) => void;
  maxSeconds?: number;
  disabled?: boolean;
  /** Aviso mostrado antes de gravar (quem ouve, para onde vai). */
  notice?: string;
  recordLabel?: string;
  /** Mostra escolher arquivo de áudio como alternativa (treino livre). */
  allowFileFallback?: boolean;
}

/**
 * Gravador com prévia: gravar → ouvir → regravar/descartar. Quem usa decide
 * se envia (speaking da aula), se é só treino livre (dashboard) ou se vira
 * feedback do professor. Parar de gravar nunca envia nada sozinho.
 */
export function AudioRecorder({
  onFileChange,
  maxSeconds = MAX_RECORDING_SECONDS,
  disabled = false,
  notice,
  recordLabel = "Gravar",
  allowFileFallback = false,
}: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [peakLevel, setPeakLevel] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const onFileChangeRef = useRef(onFileChange);
  useEffect(() => { onFileChangeRef.current = onFileChange; }, [onFileChange]);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    void audioContextRef.current?.close().catch(() => undefined);
    audioContextRef.current = null;
    setLevel(0);
  }, []);

  const clearPreview = useCallback(() => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreviewUrl(null);
    onFileChangeRef.current(null);
  }, []);

  // Ao sair da tela: para microfone, cronômetro e libera a prévia.
  useEffect(() => () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    stopTracks();
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, [stopTracks]);

  const stopRecording = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  const startRecording = async () => {
    if (isStarting || isRecording) return; // toque duplo não pede o microfone 2x
    setError(null);
    clearPreview();
    setSeconds(0);
    setPeakLevel(0);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Este navegador não oferece gravação de áudio aqui. Tente no Chrome atualizado ou envie um arquivo de áudio abaixo.");
      return;
    }
    setIsStarting(true);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (micError) {
      setIsStarting(false);
      setError(microphoneErrorMessage(micError));
      return;
    }
    streamRef.current = stream;
    let recorder: MediaRecorder;
    try {
      const mimeType = pickRecorderMimeType((candidate) => MediaRecorder.isTypeSupported(candidate));
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      setIsStarting(false);
      stopTracks();
      setError("Este aparelho não conseguiu iniciar a gravação. Tente de novo ou envie um arquivo de áudio abaixo.");
      return;
    }
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      stopTracks();
      const mimeType = normalizeAudioMimeType(recorder.mimeType) || "audio/webm";
      const blob = new Blob(chunksRef.current, { type: mimeType });
      if (blob.size === 0) {
        setError("A gravação ficou vazia. Tente gravar de novo.");
        return;
      }
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;
      setPreviewUrl(url);
      onFileChangeRef.current(new File([blob], audioFileName("gravacao", mimeType), { type: mimeType }));
    };
    recorder.onerror = () => {
      setIsStarting(false);
      setIsRecording(false);
      stopTracks();
      setError("A gravação foi interrompida neste aparelho. Tente gravar de novo ou envie um arquivo de áudio abaixo.");
    };
    recorderRef.current = recorder;
    try {
      // Timeslice: entrega pedaços durante a gravação (Android fraco não
      // perde tudo se o navegador engasgar no fim).
      recorder.start(1000);
    } catch {
      setIsStarting(false);
      stopTracks();
      setError("Este aparelho não conseguiu iniciar a gravação. Tente de novo ou envie um arquivo de áudio abaixo.");
      return;
    }
    setIsStarting(false);
    setIsRecording(true);

    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(elapsed);
      if (elapsed >= maxSeconds) stopRecording();
    }, 250);

    // Medidor de volume simples (ajuda a perceber microfone mudo).
    try {
      const context = new AudioContext();
      void context.resume().catch(() => undefined);
      audioContextRef.current = context;
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const value of data) peak = Math.max(peak, Math.abs(value - 128) / 128);
        setLevel(peak);
        setPeakLevel((current) => Math.max(current, peak));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Sem medidor a gravação continua normalmente.
    }
  };

  const pickFile = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    clearPreview();
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    onFileChangeRef.current(file);
  };

  const discard = () => {
    clearPreview();
    setSeconds(0);
    setError(null);
  };

  return (
    <div className="space-y-3">
      {notice && !isRecording && !previewUrl && (
        <p className="rounded-lg border border-border bg-card/70 p-3 text-base leading-6 text-muted-foreground">{notice}</p>
      )}
      {isRecording ? (
        <div className="space-y-3">
          <p aria-live="polite" className="text-base font-black text-foreground">
            Gravando… {formatSeconds(seconds)} de no máximo {formatSeconds(maxSeconds)}
          </p>
          <div
            className="h-3 w-full overflow-hidden rounded-full bg-muted"
            role="meter"
            aria-label="Volume do microfone"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(level * 100)}
          >
            <div
              className="h-full rounded-full bg-[#B5121B] transition-[width] duration-100"
              style={{ width: `${Math.min(100, Math.round(level * 140))}%` }}
            />
          </div>
          {seconds >= 3 && peakLevel < 0.03 && (
            <p role="alert" className="text-base font-semibold text-warn-800 dark:text-warn-200">
              Quase não estou ouvindo nada. Aproxime-se do microfone e confira se ele não está mudo.
            </p>
          )}
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#333333] px-5 py-3 text-base font-black text-white transition hover:bg-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
          >
            <Square size={18} aria-hidden="true" /> Parar gravação
          </button>
        </div>
      ) : previewUrl ? (
        <div className="space-y-3">
          <p className="text-base font-black text-foreground">Ouça a prévia antes de decidir</p>
          <audio controls src={previewUrl} className="min-h-11 w-full" aria-label="Prévia da sua gravação" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={disabled}
              onClick={() => void startRecording()}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-4 py-2.5 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white disabled:opacity-50 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]"
            >
              <RotateCcw size={18} aria-hidden="true" /> Regravar
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={discard}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border-2 border-border px-4 py-2.5 text-base font-black text-foreground transition hover:bg-muted disabled:opacity-50"
            >
              <Trash2 size={18} aria-hidden="true" /> Descartar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || isStarting}
          onClick={() => void startRecording()}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white transition hover:bg-[#8F0E15] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
        >
          <Mic size={18} aria-hidden="true" /> {isStarting ? "Abrindo o microfone…" : recordLabel}
        </button>
      )}
      {allowFileFallback && !isRecording && (
        <label className="block rounded-lg border border-dashed border-border bg-card/70 p-3 text-base text-muted-foreground">
          Ou escolha um arquivo de áudio (WebM, OGG, MP3, WAV ou MP4)
          <input type="file" accept="audio/webm,audio/ogg,audio/mpeg,audio/wav,audio/mp4,.webm,.ogg,.mp3,.wav,.mp4,.m4a" disabled={disabled} onChange={(event) => { pickFile(event.target.files?.[0]); event.currentTarget.value = ""; }} className="mt-2 block min-h-11 w-full text-base file:mr-3 file:min-h-11 file:rounded-md file:border-0 file:bg-[#B5121B] file:px-3 file:py-2.5 file:text-base file:font-bold file:text-white" />
        </label>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-warn-300 bg-warn-50 px-4 py-3 text-base font-semibold leading-6 text-warn-900 dark:border-warn-900/60 dark:bg-warn-950/30 dark:text-warn-200">
          {error}
        </p>
      )}
    </div>
  );
}
