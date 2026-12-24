"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Áudio com URL assinada (válida por ~5 min). Se a página ficar aberta e o
 * link expirar, tocar de novo renova o link antes de tocar; se der erro,
 * tenta renovar uma vez e mostra erro visível se não conseguir — sem
 * precisar recarregar a página.
 */
export function SignedAudio({
  src,
  label,
  onRenew,
  className = "min-h-11 w-full",
}: {
  src: string;
  label: string;
  onRenew?: () => Promise<string | null>;
  className?: string;
}) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [propSrc, setPropSrc] = useState(src);
  const [error, setError] = useState<string | null>(null);
  const loadedAtRef = useRef(0);
  const renewingRef = useRef(false);
  const retriedRef = useRef(false);

  // Nova URL vinda do pai substitui a atual (padrão React de ajuste por prop).
  if (src !== propSrc) {
    setPropSrc(src);
    setCurrentSrc(src);
    setError(null);
  }

  useEffect(() => {
    loadedAtRef.current = Date.now();
    retriedRef.current = false;
  }, [src]);

  const renew = async (): Promise<boolean> => {
    if (!onRenew || renewingRef.current) return false;
    renewingRef.current = true;
    try {
      const fresh = await onRenew();
      if (fresh && fresh !== currentSrc) {
        setCurrentSrc(fresh);
        loadedAtRef.current = Date.now();
        setError(null);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      renewingRef.current = false;
    }
  };

  return (
    <span className="block">
      <audio
        controls
        preload="metadata"
        src={currentSrc}
        className={className}
        aria-label={label}
        onPlay={(event) => {
          // Link com mais de 4 minutos pode ter expirado (validade ~5 min).
          if (onRenew && Date.now() - loadedAtRef.current > 4 * 60 * 1000 && !renewingRef.current) {
            const audio = event.currentTarget;
            const position = audio.currentTime;
            audio.pause();
            void renew().then((ok) => {
              if (ok) {
                const resume = () => {
                  audio.currentTime = position;
                  void audio.play().catch(() => undefined);
                  audio.removeEventListener("loadedmetadata", resume);
                };
                audio.addEventListener("loadedmetadata", resume);
              } else {
                setError("Não foi possível renovar o link do áudio. Recarregue a página e tente de novo.");
              }
            });
          }
        }}
        onError={() => {
          if (!retriedRef.current) {
            retriedRef.current = true;
            void renew().then((ok) => {
              if (!ok) setError("Não foi possível carregar este áudio. Recarregue a página e tente de novo.");
            });
          } else {
            setError("Não foi possível carregar este áudio. Recarregue a página e tente de novo.");
          }
        }}
      />
      {error && (
        <span role="alert" className="mt-1 block text-base font-semibold text-warn-800 dark:text-warn-200">
          {error}
        </span>
      )}
    </span>
  );
}
