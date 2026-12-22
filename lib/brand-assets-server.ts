import { readFile } from "node:fs/promises";
import path from "node:path";
import { BRAND_ASSETS } from "@/lib/brand-assets";

function getApplicationBaseUrl() {
  const configuredUrl = process.env.NEXTAUTH_URL?.trim();
  if (configuredUrl) return configuredUrl;

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return vercelUrl.startsWith("http") ? vercelUrl : `https://${vercelUrl}`;

  return `http://127.0.0.1:${process.env.PORT || "3000"}`;
}

const officialLogoCache = new Map<string, Promise<Uint8Array>>();

/**
 * Busca uma logo oficial no armazenamento persistente usado pelo webdev.
 * O fallback local preserva a emissão caso o proxy de assets esteja indisponível
 * durante o desenvolvimento ou em uma execução offline. O resultado fica em
 * cache no processo para não repetir a leitura a cada documento gerado.
 */
function loadOfficialLogoBytes(assetPath: string, fileName: string) {
  const cached = officialLogoCache.get(fileName);
  if (cached) return cached;

  const loading = (async () => {
    try {
      const response = await fetch(new URL(assetPath, getApplicationBaseUrl()), {
        cache: "no-store",
      });
      if (response.ok) {
        return new Uint8Array(await response.arrayBuffer());
      }
    } catch {
      // Usa o fallback local abaixo.
    }

    return readFile(path.join(process.cwd(), "public", fileName));
  })();

  officialLogoCache.set(fileName, loading);
  loading.catch(() => {
    if (officialLogoCache.get(fileName) === loading) {
      officialLogoCache.delete(fileName);
    }
  });
  return loading;
}

export async function loadOfficialPrincipalLogoBytes() {
  return loadOfficialLogoBytes(BRAND_ASSETS.principal, "logo-principal.png");
}

/** Logo horizontal oficial (cabeçalho/documento), usada no certificado. */
export async function loadOfficialHorizontalLogoBytes() {
  return loadOfficialLogoBytes(BRAND_ASSETS.horizontal, "logo-horizontal.png");
}
