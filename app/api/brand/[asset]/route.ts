const loaders = {
  "logo-horizontal-v2.png": () => import("@/lib/brand-data/logo-horizontal-v3"),
  "logo-compacta-v2.png": () => import("@/lib/brand-data/logo-compacta-v3"),
  "logo-principal-v2.png": () => import("@/lib/brand-data/logo-principal-v3"),
  "logo-simbolo-v2.png": () => import("@/lib/brand-data/logo-icone-azul-v3"),
  "logo-monocromatica-v2.png": () => import("@/lib/brand-data/logo-monocromatica-v2"),
  "logo-fundo-vermelho-v2.png": () => import("@/lib/brand-data/logo-fundo-vermelho-v2"),
  "logo-simbolo-fundo-vermelho-v2.png": () => import("@/lib/brand-data/logo-simbolo-fundo-vermelho-v2"),
  "logo-icone-azul-v2.png": () => import("@/lib/brand-data/logo-icone-azul-v3"),
  "logo-icone-vermelho-v2.png": () => import("@/lib/brand-data/logo-icone-vermelho-v2"),
  "logo-icone-p-branco-vermelho-v2.png": () => import("@/lib/brand-data/logo-icone-p-branco-vermelho-v2"),
  "favicon-v2.png": () => import("@/lib/brand-data/favicon-v3"),
  "favicon-v1.png": () => import("@/lib/brand-data/favicon-v3"),
  "favicon-p-branco-vermelho-v2.png": () => import("@/lib/brand-data/favicon-p-branco-vermelho-v2"),
  "apple-touch-icon-v2.png": () => import("@/lib/brand-data/apple-touch-icon-v3"),
  "favicon.ico": () => import("@/lib/brand-data/favicon-v3-ico"),
  "logo-horizontal-v3.png": () => import("@/lib/brand-data/logo-horizontal-v3"),
  "logo-compacta-v3.png": () => import("@/lib/brand-data/logo-compacta-v3"),
  "logo-principal-v3.png": () => import("@/lib/brand-data/logo-principal-v3"),
  "logo-icone-azul-v3.png": () => import("@/lib/brand-data/logo-icone-azul-v3"),
  "favicon-v3.png": () => import("@/lib/brand-data/favicon-v3"),
  "apple-touch-icon-v3.png": () => import("@/lib/brand-data/apple-touch-icon-v3"),
  "favicon-v3.ico": () => import("@/lib/brand-data/favicon-v3-ico"),
  "favicon-p-branco-vermelho.ico": () => import("@/lib/brand-data/favicon-p-branco-vermelho"),
} as const;

type BrandAsset = keyof typeof loaders;

export async function GET(
  _request: Request,
  context: { params: Promise<{ asset: string }> },
) {
  const { asset } = await context.params;
  const loader = loaders[asset as BrandAsset];
  if (!loader) return new Response("Not found", { status: 404 });
  const { base64 } = await loader();
  const bytes = Buffer.from(base64, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": asset.endsWith(".ico") ? "image/x-icon" : "image/png",
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
