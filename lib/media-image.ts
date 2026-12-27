import { createClient } from "@supabase/supabase-js";
import { readValidatedUpload, UploadValidationError } from "@/lib/upload-content";
import { contentHashName, STORAGE_QUOTAS } from "@/lib/storage-policy";
import { stripImageMetadata } from "@/lib/image-metadata";

export const MEDIA_IMAGE_BUCKET = "educational-images";
export const MEDIA_IMAGE_MAX_BYTES = STORAGE_QUOTAS.imageBytes;
export const MEDIA_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

type MediaImageMimeType = (typeof MEDIA_IMAGE_MIME_TYPES)[number];

export function validateMediaImage(input: { mimeType: string; size: number }) {
  if (!MEDIA_IMAGE_MIME_TYPES.includes(input.mimeType as MediaImageMimeType)) return { valid: false as const, error: "Escolha uma imagem JPG, PNG, WebP ou GIF." };
  if (!Number.isFinite(input.size) || input.size <= 0 || input.size > MEDIA_IMAGE_MAX_BYTES) return { valid: false as const, error: "A imagem deve ter no máximo 5 MB. Comprima antes de enviar." };
  return { valid: true as const };
}

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Storage de imagens educacionais não está configurado no servidor.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function ensureBucket(supabase: ReturnType<typeof getSupabaseAdmin>) {
  const { data, error: getError } = await supabase.storage.getBucket(MEDIA_IMAGE_BUCKET);
  if (getError && getError.status !== 404 && !/bucket not found/i.test(getError.message)) {
    throw getError;
  }
  if (data) {
    // Imagem educacional é pública por desenho (capa/ilustração exibida
    // direto da URL); flag diferente da esperada falha fechado.
    if (!data.public) {
      throw new Error("O bucket de imagens educacionais não está com a visibilidade esperada.");
    }
    return;
  }
  const { error } = await supabase.storage.createBucket(MEDIA_IMAGE_BUCKET, {
    public: true,
    allowedMimeTypes: [...MEDIA_IMAGE_MIME_TYPES],
    fileSizeLimit: `${MEDIA_IMAGE_MAX_BYTES}B`,
  });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
}

export async function uploadEducationalImage(ownerId: number, file: File, context: "course" | "material" | "assessment") {
  const validation = validateMediaImage({ mimeType: file.type, size: file.size });
  if (!validation.valid) throw new UploadValidationError(validation.error, file.size > MEDIA_IMAGE_MAX_BYTES ? 413 : 400);
  const rawBytes = await readValidatedUpload(file, file.type);
  // EXIF/GPS fora também da imagem educacional (foto de celular do professor).
  const bytes = stripImageMetadata(rawBytes, file.type);
  const supabase = getSupabaseAdmin();
  await ensureBucket(supabase);
  const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1] || "bin";
  const objectPath = `${context}/${ownerId}/${contentHashName(bytes, extension)}`;
  const storage = supabase.storage.from(MEDIA_IMAGE_BUCKET);
  const { error } = await storage.upload(objectPath, bytes, { contentType: file.type, cacheControl: "31536000", upsert: false });
  // Deduplicação: mesmo conteúdo já existe neste caminho; reutilizar.
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  const { data } = storage.getPublicUrl(objectPath);
  return { objectPath, url: data.publicUrl };
}
