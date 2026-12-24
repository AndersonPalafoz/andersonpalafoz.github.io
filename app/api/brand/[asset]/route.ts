// Aliases v2-v4 (horizontal/compacta/principal) servem o desenho v5
// aprovado e contornos v1-v4 servem o v6: URLs antigas continuam vivas,
// mas nenhuma serve mais desenho superado. Ícone contorno v1 é vigente.
const loaders = {
  "logo-horizontal-v2.png": () => import("@/lib/brand-data/logo-horizontal-v5"),
  "logo-compacta-v2.png": () => import("@/lib/brand-data/logo-compacta-v5"),
  "logo-principal-v2.png": () => import("@/lib/brand-data/logo-principal-v5"),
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
  "logo-horizontal-v3.png": () => import("@/lib/brand-data/logo-horizontal-v5"),
  "logo-compacta-v3.png": () => import("@/lib/brand-data/logo-compacta-v5"),
  "logo-principal-v3.png": () => import("@/lib/brand-data/logo-principal-v5"),
  "logo-icone-azul-v3.png": () => import("@/lib/brand-data/logo-icone-azul-v3"),
  "favicon-v3.png": () => import("@/lib/brand-data/favicon-v3"),
  "apple-touch-icon-v3.png": () => import("@/lib/brand-data/apple-touch-icon-v3"),
  "favicon-v3.ico": () => import("@/lib/brand-data/favicon-v3-ico"),
  "favicon-p-branco-vermelho.ico": () => import("@/lib/brand-data/favicon-p-branco-vermelho"),
  "logo-horizontal-v4.png": () => import("@/lib/brand-data/logo-horizontal-v5"),
  "logo-compacta-v4.png": () => import("@/lib/brand-data/logo-compacta-v5"),
  "logo-principal-v4.png": () => import("@/lib/brand-data/logo-principal-v5"),
  "logo-icone-azul-v4.png": () => import("@/lib/brand-data/logo-icone-azul-v3"),
  "favicon-v4.png": () => import("@/lib/brand-data/favicon-v3"),
  "apple-touch-icon-v4.png": () => import("@/lib/brand-data/apple-touch-icon-v3"),
  "favicon-v4.ico": () => import("@/lib/brand-data/favicon-v3-ico"),
  "og-anderson-palafoz.png": () => import("@/lib/brand-data/og-anderson-palafoz"),
  "logo-compacta-contorno-v1.png": () => import("@/lib/brand-data/logo-compacta-contorno-v6"),
  "logo-horizontal-contorno-v1.png": () => import("@/lib/brand-data/logo-horizontal-contorno-v6"),
  "logo-icone-contorno-v1.png": () => import("@/lib/brand-data/logo-icone-contorno-v1"),
  "logo-horizontal-v5.png": () => import("@/lib/brand-data/logo-horizontal-v5"),
  "logo-compacta-v5.png": () => import("@/lib/brand-data/logo-compacta-v5"),
  "logo-principal-v5.png": () => import("@/lib/brand-data/logo-principal-v5"),
  "logo-compacta-contorno-v2.png": () => import("@/lib/brand-data/logo-compacta-contorno-v6"),
  "logo-horizontal-contorno-v2.png": () => import("@/lib/brand-data/logo-horizontal-contorno-v6"),
  "logo-compacta-contorno-v3.png": () => import("@/lib/brand-data/logo-compacta-contorno-v6"),
  "logo-horizontal-contorno-v3.png": () => import("@/lib/brand-data/logo-horizontal-contorno-v6"),
  "logo-compacta-contorno-v4.png": () => import("@/lib/brand-data/logo-compacta-contorno-v6"),
  "logo-horizontal-contorno-v4.png": () => import("@/lib/brand-data/logo-horizontal-contorno-v6"),
  "logo-compacta-contorno-v6.png": () => import("@/lib/brand-data/logo-compacta-contorno-v6"),
  "logo-horizontal-contorno-v6.png": () => import("@/lib/brand-data/logo-horizontal-contorno-v6"),
} as const;

type BrandAsset = keyof typeof loaders;

// Bytes decodificados ficam em memória do processo: a logo é pedida em
// toda página e decodificar base64 a cada requisição é CPU repetida no
// servidor sem nenhum ganho (o arquivo é imutável e versionado no nome).
const decodedCache = new Map<BrandAsset, Uint8Array<ArrayBuffer>>();

export async function GET(
  _request: Request,
  context: { params: Promise<{ asset: string }> },
) {
  const { asset } = await context.params;
  const loader = loaders[asset as BrandAsset];
  if (!loader) return new Response("Not found", { status: 404 });
  let bytes = decodedCache.get(asset as BrandAsset);
  if (!bytes) {
    const { base64 } = await loader();
    bytes = Uint8Array.from(Buffer.from(base64, "base64"));
    decodedCache.set(asset as BrandAsset, bytes);
  }
  return new Response(bytes, {
    headers: {
      "Content-Type": asset.endsWith(".ico") ? "image/x-icon" : "image/png",
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
