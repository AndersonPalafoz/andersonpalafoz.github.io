"use client";

import { useState } from "react";
import { youtubeEmbedUrl, youtubeVideoId, youtubeWatchUrl } from "@/lib/apis/youtube";

/**
 * Fachada de privacidade: nada do Google carrega até o toque.
 * Fonte 16px+, alvo 44px+ (piso A14), rótulo claro p/ leitor de tela.
 */
export function YouTubeFacade({ video, title }: { video: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const id = youtubeVideoId(video);
  if (!id) return null;
  const embed = youtubeEmbedUrl(id)!;

  if (playing) {
    return (
      <div style={{ aspectRatio: "16 / 9", width: "100%" }}>
        <iframe
          src={`${embed}&autoplay=1`}
          title={title}
          allow="accelerometer; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          style={{ width: "100%", height: "100%", border: 0, borderRadius: 12 }}
        />
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <button
        type="button"
        onClick={() => setPlaying(true)}
        aria-label={`Assistir ao vídeo: ${title}. O YouTube só carrega depois do toque.`}
        style={{
          minHeight: 44, fontSize: 16, lineHeight: 1.4, cursor: "pointer",
          borderRadius: 12, border: "2px solid #0B1F3A", padding: "16px",
          background: "#0B1F3A", color: "#FFFFFF", textAlign: "left",
        }}
      >
        ▶ {title}
        <span style={{ display: "block", fontSize: 16, opacity: 0.85 }}>
          Toque para assistir. Nada do YouTube carrega antes disso.
        </span>
      </button>
      <a
        href={youtubeWatchUrl(id)!}
        target="_blank" rel="noopener noreferrer"
        style={{ fontSize: 16, minHeight: 44, display: "inline-flex",
          alignItems: "center", color: "#B5121B" }}
      >
        Abrir no YouTube
      </a>
    </div>
  );
}
