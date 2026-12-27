import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "@/lib/auth-secret";

/**
 * Token assinado e curto para baixar material sem expor a URL crua do
 * arquivo. A rota de download confere o acesso e devolve
 * `/api/materials/<id>/download/file?token=...`; o proxy valida assinatura,
 * material, usuário e expiração antes de buscar o arquivo na origem.
 * Token vazado vale por minutos e só para aquele material/usuário.
 */
export const MATERIAL_DOWNLOAD_TOKEN_TTL_MS = 5 * 60 * 1000;
export const MATERIAL_PREVIEW_TOKEN_TTL_MS = 60 * 60 * 1000;
export type MaterialTokenPurpose = "download" | "preview";

export type MaterialDownloadScope = "material" | "portal";

type TokenPayload = {
  materialId: number;
  userId: number | null;
  expiresAt: number;
  purpose?: MaterialTokenPurpose;
  // Escopo separa os namespaces de ID: material da biblioteca e material
  // de turma externa (portal) têm tabelas/IDs independentes — token de um
  // nunca baixa o outro. Token antigo sem escopo vale só como "material".
  scope?: MaterialDownloadScope;
};

function sign(payload: string) {
  return createHmac("sha256", getAuthSecret())
    .update(`material-download:${payload}`)
    .digest("base64url");
}

export function createMaterialDownloadToken(
  materialId: number,
  userId: number | null,
  now = Date.now(),
  purposeOrScope: MaterialTokenPurpose | MaterialDownloadScope = "download",
  scope: MaterialDownloadScope = "material",
): string {
  const purpose: MaterialTokenPurpose =
    purposeOrScope === "preview" || purposeOrScope === "download" ? purposeOrScope : "download";
  const effectiveScope: MaterialDownloadScope =
    purposeOrScope === "portal" || purposeOrScope === "material" ? purposeOrScope : scope;
  const payload: TokenPayload = {
    materialId,
    userId,
    expiresAt: now + (purpose === "preview" ? MATERIAL_PREVIEW_TOKEN_TTL_MS : MATERIAL_DOWNLOAD_TOKEN_TTL_MS),
    purpose,
    scope: effectiveScope,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyMaterialDownloadToken(
  token: string | null | undefined,
  materialId: number,
  now = Date.now(),
  scope: MaterialDownloadScope = "material",
): TokenPayload | null {
  if (!token) return null;
  const [encoded, signature, ...rest] = token.split(".");
  if (!encoded || !signature || rest.length > 0) return null;

  const expected = sign(encoded);
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as TokenPayload;
    if (payload.materialId !== materialId) return null;
    if ((payload.scope ?? "material") !== scope) return null;
    if (!Number.isFinite(payload.expiresAt) || payload.expiresAt < now) return null;
    return payload;
  } catch {
    return null;
  }
}

export function materialDownloadPath(materialId: number, userId: number | null, purpose: MaterialTokenPurpose = "download") {
  const token = createMaterialDownloadToken(materialId, userId, Date.now(), purpose);
  return `/api/materials/${materialId}/download/file?token=${encodeURIComponent(token)}`;
}

export function portalMaterialDownloadPath(materialId: number, userId: number) {
  const token = createMaterialDownloadToken(materialId, userId, Date.now(), "portal");
  return `/api/aluno/portal/materials/${materialId}/download/file?token=${encodeURIComponent(token)}`;
}
