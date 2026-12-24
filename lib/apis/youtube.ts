/**
 * YouTube sem chave e sem rastrear antes do clique: fachada própria
 * (nenhum pedido ao Google ao abrir a página) e, só após o toque,
 * embed em youtube-nocookie.com. Sem thumbnail do Google (vazaria IP),
 * sem autoplay, sem vídeos relacionados de terceiros (rel=0).
 */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function youtubeVideoId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (VIDEO_ID.test(value)) return value;
  try {
    const u = new URL(value);
    const hosts = ["youtube.com", "www.youtube.com", "m.youtube.com",
      "youtube-nocookie.com", "www.youtube-nocookie.com", "youtu.be"];
    if (!hosts.includes(u.hostname)) return null;
    const candidate = u.hostname === "youtu.be"
      ? u.pathname.slice(1)
      : u.pathname.startsWith("/embed/") || u.pathname.startsWith("/shorts/")
        ? u.pathname.split("/")[2]
        : u.searchParams.get("v");
    return candidate && VIDEO_ID.test(candidate) ? candidate : null;
  } catch { return null; }
}

export function youtubeEmbedUrl(id: string): string | null {
  if (!VIDEO_ID.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}` +
    `?rel=0&modestbranding=1&playsinline=1`;
}

export function youtubeWatchUrl(id: string): string | null {
  return VIDEO_ID.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
}
