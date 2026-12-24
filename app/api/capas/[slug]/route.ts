const loaders = {
  "guia-sobrevivencia.jpg": async () => (await import("@/components/materiais-capas")).capaGuia,
  "frases-dia-a-dia.jpg": async () => (await import("@/components/materiais-capas")).capaFrases,
  "workbook-present-simple.jpg": async () => (await import("@/components/materiais-capas")).capaWorkbook,
  "entrevistas.jpg": async () => (await import("@/components/materiais-capas")).capaEntrevistas,
  "trabalho-mensagens.jpg": async () => (await import("@/components/materiais-capas-20261214")).capaTrabalho20261214,
  "workbook-past-simple.jpg": async () => (await import("@/components/materiais-capas-20261214")).capaPastSimple20261214,
  "guia-pronuncia-th.jpg": async () => (await import("@/components/materiais-capas-guias")).capaGuiaPronunciaTh,
  "guia-tempos-passado.jpg": async () => (await import("@/components/materiais-capas-guias")).capaGuiaTemposVerbaisPassado,
  "guia-verbos-modais.jpg": async () => (await import("@/components/materiais-capas-guias")).capaGuiaVerbosModais,
  "guia-sintaxe-avancada.jpg": async () => (await import("@/components/materiais-capas-guias")).capaGuiaSintaxeAvancada,
} as const;

type CoverSlug = keyof typeof loaders;

// Idem /api/brand: capa imutável e versionada pelo slug, decodifica uma
// vez por processo em vez de a cada requisição.
const decodedCache = new Map<CoverSlug, Uint8Array<ArrayBuffer>>();

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const loader = loaders[slug as CoverSlug];
  if (!loader) return new Response("Not found", { status: 404 });
  let bytes = decodedCache.get(slug as CoverSlug);
  if (!bytes) {
    const dataUri = await loader();
    const base64 = dataUri.slice(dataUri.indexOf(",") + 1);
    bytes = Uint8Array.from(Buffer.from(base64, "base64"));
    decodedCache.set(slug as CoverSlug, bytes);
  }
  // Imutável só para URL versionada (?v=N em lib/material-covers.ts);
  // slug sem versão revalida em 1 dia, para capa trocada não prender (B17).
  const versioned = new URL(request.url).searchParams.has("v");
  const etag = `W/"${slug}-${bytes.length}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(bytes.length),
      ETag: etag,
      "Cache-Control": versioned
        ? "public, max-age=31536000, immutable"
        : "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
