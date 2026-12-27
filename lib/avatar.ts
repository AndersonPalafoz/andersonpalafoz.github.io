import { createClient } from "@supabase/supabase-js";
import { readValidatedUpload, UploadValidationError } from "@/lib/upload-content";
import { stripImageMetadata } from "@/lib/image-metadata";

export const AVATAR_BUCKET = "profile-avatars";
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];

export function validateAvatarInput(input: { mimeType: string; size: number }) {
  if (!AVATAR_MIME_TYPES.includes(input.mimeType as AvatarMimeType)) {
    return {
      valid: false as const,
      error: "Escolha uma imagem JPG, PNG ou WebP.",
    };
  }

  if (!Number.isFinite(input.size) || input.size <= 0 || input.size > AVATAR_MAX_BYTES) {
    return {
      valid: false as const,
      error: "A foto deve ter no máximo 2 MB.",
    };
  }

  return { valid: true as const };
}

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Storage de avatares não está configurado no servidor.");
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * DECISÃO PENDENTE DE ANDERSON (26/12/2026): avatar público ou privado.
 * Hoje a foto é exibida direto da URL gravada em sessão/fórum/comentários;
 * bucket privado exigiria URL assinada resolvida em cada exibição (a
 * sessão dura 7 dias, URL assinada expiraria no meio) — mudança de
 * exibição, não só de storage. Até a decisão, o bucket segue público de
 * forma consciente e documentada na política de privacidade, com EXIF
 * removido no upload e objeto antigo apagado na troca/remoção.
 * A flag é conferida a cada uso: se o bucket deixar de ser público (ou
 * virar público quando a decisão for privado), falha fechado em vez de
 * gravar foto em bucket com visibilidade diferente da esperada.
 */
async function ensureAvatarBucket(supabase: ReturnType<typeof getSupabaseAdmin>) {
  const { data: bucket, error: getError } = await supabase.storage.getBucket(AVATAR_BUCKET);
  if (getError && getError.status !== 404 && !/bucket not found/i.test(getError.message)) {
    throw getError;
  }
  if (bucket) {
    if (!bucket.public) {
      throw new Error("O bucket de fotos de perfil não está com a visibilidade esperada.");
    }
    return;
  }

  const { error } = await supabase.storage.createBucket(AVATAR_BUCKET, {
    public: true,
    allowedMimeTypes: [...AVATAR_MIME_TYPES],
    fileSizeLimit: `${AVATAR_MAX_BYTES}B`,
  });

  if (error && !/already exists|duplicate/i.test(error.message)) {
    throw error;
  }
}

/**
 * Caminho do objeto a partir da URL pública gravada, só se ela for deste
 * bucket e deste usuário. URL externa (Google) ou de outro usuário: null,
 * nunca apaga arquivo que não é o avatar da própria conta.
 */
export function avatarObjectPathFromUrl(
  value: string | null | undefined,
  userId: number,
): string | null {
  if (!value) return null;
  let pathname: string;
  try {
    const url = new URL(value);
    const storageOrigin = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).origin : null;
    if (storageOrigin && url.origin !== storageOrigin) return null;
    pathname = url.pathname;
  } catch {
    return null;
  }
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const index = pathname.indexOf(marker);
  if (index < 0) return null;
  const objectPath = decodeURIComponent(pathname.slice(index + marker.length));
  return new RegExp(`^users/${userId}/[a-zA-Z0-9-]+\\.(jpg|png|webp)$`).test(objectPath)
    ? objectPath
    : null;
}

/** Apaga o objeto do avatar (troca, remoção ou desfazer upload). */
export async function deleteAvatarObject(objectPath: string | null | undefined) {
  if (!objectPath) return false;
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([objectPath]);
  if (error) throw error;
  return true;
}

/**
 * Apaga o avatar antigo a partir da URL gravada, sem derrubar a operação
 * principal se o storage falhar: registra o órfão no log para limpeza.
 */
export async function deletePreviousAvatar(
  previousUrl: string | null | undefined,
  userId: number,
  nextObjectPath?: string,
) {
  const objectPath = avatarObjectPathFromUrl(previousUrl, userId);
  if (!objectPath || objectPath === nextObjectPath) return;
  try {
    await deleteAvatarObject(objectPath);
  } catch (error) {
    console.error("Não foi possível apagar a foto de perfil anterior:", error);
  }
}

export async function uploadAvatar(userId: number, file: File) {
  const validation = validateAvatarInput({ mimeType: file.type, size: file.size });
  if (!validation.valid) {
    throw new UploadValidationError(validation.error, file.size > AVATAR_MAX_BYTES ? 413 : 400);
  }

  const rawBytes = await readValidatedUpload(file, file.type);
  // EXIF/GPS/XMP fora antes de gravar: foto de celular não leva localização.
  const bytes = stripImageMetadata(rawBytes, file.type);
  const supabase = getSupabaseAdmin();
  await ensureAvatarBucket(supabase);

  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const objectPath = `users/${userId}/${crypto.randomUUID()}.${extension}`;
  const storage = supabase.storage.from(AVATAR_BUCKET);

  const { error } = await storage.upload(objectPath, bytes, {
    contentType: file.type,
    // Cada upload recebe UUID próprio; a URL nunca é reutilizada ao trocar a foto.
    cacheControl: "31536000",
    upsert: false,
  });

  if (error) throw error;

  const { data } = storage.getPublicUrl(objectPath);
  return { objectPath, url: data.publicUrl };
}
