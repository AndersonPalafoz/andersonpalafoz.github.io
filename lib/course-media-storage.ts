import { createClient } from "@supabase/supabase-js";

/**
 * Mídia de curso no Supabase Storage (24/12/2026, Gramática A2).
 *
 * Os binários (áudio, vídeo, imagem, ficha e gabarito) NÃO moram no
 * repositório nem em public/: ficam no bucket PRIVADO `course-media` e o
 * banco guarda só a referência `supabase:course-media/<caminho>`. A URL
 * assinada e curta só é emitida no servidor, depois da checagem de acesso
 * (aula liberada para o aluno, material liberado para o papel dele) —
 * gabarito do professor nunca ganha URL pública nem adivinhável.
 *
 * Credenciais: SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY, só no servidor
 * (mesma rota já usada por learning-audio/certificates/educational-images
 * em lib/learning-storage.ts e lib/media-image.ts). Nunca NEXT_PUBLIC_.
 */

export const COURSE_MEDIA_BUCKET = "course-media";
export const COURSE_MEDIA_REF_PREFIX = `supabase:${COURSE_MEDIA_BUCKET}/`;
export const COURSE_MEDIA_MAX_BYTES = 15 * 1024 * 1024;
export const COURSE_MEDIA_MIME_TYPES = [
  "audio/mpeg",
  "video/mp4",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
] as const;

const CONTENT_TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

export function courseMediaContentType(objectPath: string): string | null {
  const dot = objectPath.lastIndexOf(".");
  if (dot < 0) return null;
  return CONTENT_TYPES[objectPath.slice(dot).toLowerCase()] ?? null;
}

/**
 * Valida o caminho do objeto dentro do bucket: segmentos simples, sem
 * fuga de pasta, sem barra inicial e com extensão de mídia conhecida.
 */
export function isValidCourseMediaObjectPath(objectPath: string): boolean {
  if (!objectPath || objectPath.length > 300) return false;
  if (objectPath.startsWith("/") || objectPath.includes("\\")) return false;
  if (!courseMediaContentType(objectPath)) return false;
  return objectPath
    .split("/")
    .every((segment) => /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(segment) && segment !== "..");
}

export function courseMediaRef(objectPath: string): string {
  return `${COURSE_MEDIA_REF_PREFIX}${objectPath}`;
}

/** Extrai o caminho do objeto de uma referência do banco, ou null. */
export function parseCourseMediaRef(value: string | null | undefined): string | null {
  if (!value || !value.startsWith(COURSE_MEDIA_REF_PREFIX)) return null;
  const objectPath = value.slice(COURSE_MEDIA_REF_PREFIX.length);
  return isValidCourseMediaObjectPath(objectPath) ? objectPath : null;
}

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Storage de mídia de curso não está configurado no servidor.");
  }
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * O Supabase nem sempre responde 404 para bucket inexistente: em produção
 * (25/12/2026) getBucket devolveu "Bucket not found" com outro status e a
 * rota abortava antes de criar o bucket. Tratar a mensagem como ausência.
 */
export function isBucketNotFoundError(error: { status?: number; message?: string } | null | undefined): boolean {
  if (!error) return false;
  return error.status === 404 || /bucket not found/i.test(error.message ?? "");
}

/**
 * Garante o bucket privado. Se ele já existir PÚBLICO, recusa usar:
 * mídia paga e gabarito não podem ficar em bucket público.
 */
async function ensurePrivateBucket() {
  const supabase = getSupabaseAdmin();
  const { data, error: getError } = await supabase.storage.getBucket(COURSE_MEDIA_BUCKET);
  if (getError && !isBucketNotFoundError(getError)) throw getError;
  if (data) {
    if (data.public) {
      throw new Error("O bucket course-media precisa ser privado antes de ser utilizado.");
    }
    return supabase;
  }
  const { error } = await supabase.storage.createBucket(COURSE_MEDIA_BUCKET, {
    public: false,
    allowedMimeTypes: [...COURSE_MEDIA_MIME_TYPES],
    fileSizeLimit: `${COURSE_MEDIA_MAX_BYTES}B`,
  });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  const { data: created, error: verifyError } = await supabase.storage.getBucket(COURSE_MEDIA_BUCKET);
  if (verifyError || !created || created.public) {
    throw new Error("Não foi possível confirmar a privacidade do bucket course-media.");
  }
  return supabase;
}

/** URL assinada curta; só chamar depois da checagem de acesso. */
export async function createSignedCourseMediaUrl(
  value: string | null | undefined,
  expiresIn = 3600,
): Promise<string | null> {
  const objectPath = parseCourseMediaRef(value);
  if (!objectPath) return null;
  const supabase = await ensurePrivateBucket();
  const { data, error } = await supabase.storage
    .from(COURSE_MEDIA_BUCKET)
    .createSignedUrl(objectPath, expiresIn);
  if (error || !data?.signedUrl) {
    throw error ?? new Error("Não foi possível gerar o link seguro da mídia.");
  }
  return data.signedUrl;
}

/**
 * Sobe um objeto já validado por quem chama (allowlist + hash). Upsert é
 * seguro aqui porque o conteúdo é fixado por sha256 no registro da mídia.
 */
export async function uploadCourseMedia(objectPath: string, bytes: Uint8Array) {
  if (!isValidCourseMediaObjectPath(objectPath)) {
    throw new Error(`Caminho de mídia inválido: ${objectPath}`);
  }
  const contentType = courseMediaContentType(objectPath);
  if (!contentType || bytes.byteLength === 0 || bytes.byteLength > COURSE_MEDIA_MAX_BYTES) {
    throw new Error(`Arquivo de mídia inválido: ${objectPath}`);
  }
  const supabase = await ensurePrivateBucket();
  const { error } = await supabase.storage.from(COURSE_MEDIA_BUCKET).upload(objectPath, bytes, {
    contentType,
    cacheControl: "3600",
    upsert: true,
  });
  if (error) throw error;
  return { objectPath, ref: courseMediaRef(objectPath), bytes: bytes.byteLength };
}

/** Lista os caminhos presentes sob um prefixo (pastas de um nível). */
export async function listCourseMediaObjects(prefix: string): Promise<string[]> {
  const supabase = await ensurePrivateBucket();
  const found: string[] = [];
  const walk = async (folder: string): Promise<void> => {
    const { data, error } = await supabase.storage
      .from(COURSE_MEDIA_BUCKET)
      .list(folder, { limit: 1000 });
    if (error) throw error;
    for (const entry of data ?? []) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      // Pasta no Storage vem sem id/metadata de arquivo.
      if (!entry.id && !entry.metadata) await walk(path);
      else found.push(path);
    }
  };
  await walk(prefix.replace(/\/$/, ""));
  return found.sort();
}
