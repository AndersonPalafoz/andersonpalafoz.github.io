"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Expand, Minus, Plus, X } from "lucide-react";
import type { LearningImage as LearningImageData } from "@/lib/learning-image";

/**
 * Imagem de aprendizagem com legenda-tarefa, descrição longa, crédito/fonte
 * e zoom por toque (piloto iniciantes).
 *
 * A14: imagem responsiva (w-full h-auto, object-contain — nunca corta placa,
 * relógio ou seta que carrega a resposta), texto funcional em text-base
 * (16px) ou maior, alvos de toque de no mínimo 44px (min-h-11/min-w-11) e
 * zoom carregando a mesma variante leve só ao tocar.
 */
export function LearningImage({ image }: { image: LearningImageData }) {
  const [zoomOpen, setZoomOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const closeZoom = useCallback(() => {
    setZoomOpen(false);
    setScale(1);
    openButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!zoomOpen) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeZoom();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [zoomOpen, closeZoom]);

  const creditLine = (
    <p className="text-base leading-6 text-muted-foreground">
      {image.credit} · Fonte:{" "}
      <a
        href={image.sourceUrl}
        className="inline-touch-link break-all font-semibold text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-brand-300"
      >
        {image.sourceUrl}
      </a>{" "}
      · Licença:{" "}
      {image.license === "own-work"
        ? "obra própria"
        : image.licenseUrl
          ? `${image.license} ${image.licenseVersion ?? ""}`.trim()
          : "a verificar"}
    </p>
  );

  if (image.status === "placeholder" || !image.src) {
    // Placeholder honesto: mostra a tarefa em texto, sem fingir imagem
    // nem licença. Não é imagem final e a validação barra a publicação.
    return (
      <figure className="surface-card flex flex-col gap-3 p-5">
        <div
          role="img"
          aria-label={image.alt}
          className="flex aspect-[8/5] w-full items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/60 p-5 text-center"
        >
          <p className="text-base font-semibold leading-6 text-muted-foreground">
            Imagem em produção — ainda sem arquivo nem licença verificada.
          </p>
        </div>
        <figcaption className="flex flex-col gap-2">
          <p className="text-base font-bold leading-6 text-foreground">{image.caption}</p>
          <p className="text-base leading-6 text-muted-foreground">{image.longDescription}</p>
          {creditLine}
        </figcaption>
      </figure>
    );
  }

  const zoomSrc = image.zoomSrc ?? image.src;

  return (
    <figure className="surface-card flex flex-col gap-3 p-5">
      <button
        ref={openButtonRef}
        type="button"
        onClick={() => setZoomOpen(true)}
        aria-haspopup="dialog"
        aria-label={`Ampliar imagem: ${image.caption}`}
        className="group relative block min-h-11 w-full overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG próprio leve; otimizador não agrega e o zoom usa o mesmo arquivo */}
        <img
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          loading="lazy"
          decoding="async"
          className="h-auto w-full max-w-full object-contain"
        />
        <span className="absolute bottom-2 right-2 inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg bg-[#0B1F3A] px-3 text-base font-bold text-white">
          <Expand size={18} aria-hidden="true" /> Ampliar
        </span>
      </button>
      <figcaption className="flex flex-col gap-2">
        <p className="text-base font-bold leading-6 text-foreground">{image.caption}</p>
        <p className="text-base leading-6 text-muted-foreground">{image.taskPrompt}</p>
        <p className="text-base leading-6 text-muted-foreground">{image.longDescription}</p>
        {creditLine}
      </figcaption>

      {zoomOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Imagem ampliada: ${image.caption}`}
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4"
        >
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 pb-3">
            <p className="text-base font-bold leading-6 text-white">{image.caption}</p>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setScale((value) => Math.max(1, value - 0.5))}
                disabled={scale <= 1}
                aria-label="Diminuir zoom"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-white text-base font-bold text-[#0B1F3A] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Minus size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setScale((value) => Math.min(3, value + 0.5))}
                disabled={scale >= 3}
                aria-label="Aumentar zoom"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-white text-base font-bold text-[#0B1F3A] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Plus size={20} aria-hidden="true" />
              </button>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeZoom}
                aria-label="Fechar imagem ampliada"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-[#B5121B] text-base font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X size={20} aria-hidden="true" /> Fechar
              </button>
            </div>
          </div>
          <div className="mx-auto w-full max-w-5xl flex-1 overflow-auto rounded-lg bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element -- zoom do mesmo SVG próprio */}
            <img
              src={zoomSrc}
              alt={image.alt}
              width={image.width}
              height={image.height}
              className="h-auto max-w-none object-contain"
              style={{ width: `${scale * 100}%` }}
            />
          </div>
          <p className="mx-auto w-full max-w-5xl pt-3 text-base leading-6 text-white">
            {image.longDescription}
          </p>
        </div>
      ) : null}
    </figure>
  );
}
