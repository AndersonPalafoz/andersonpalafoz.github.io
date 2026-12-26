import { createClient } from "@supabase/supabase-js";
import { matchesUploadContent, readValidatedUpload, UploadValidationError } from "@/lib/upload-content";
import { audioExtensionForMimeType, normalizeAudioMimeType } from "@/lib/audio-mime";
import { contentHashName, STORAGE_QUOTAS } from "@/lib/storage-policy";

export const LEARNING_AUDIO_BUCKET = "learning-audio";
export const CERTIFICATE_BUCKET = "certificates";
export const SIGNED_CERTIFICATE_BUCKET = "signed-certificates";
export const SIGNED_CERTIFICATE_MAX_BYTES = 5 * 1024 * 1024;
export const LEARNING_AUDIO_MAX_BYTES = STORAGE_QUOTAS.listeningAudioBytes;
export const SPEAKING_AUDIO_MAX_BYTES = STORAGE_QUOTAS.speakingAudioBytes;
export const LEARNING_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
  "audio/mp4",
] as const;

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey)
    throw new Error("Storage educacional não está configurado no servidor.");
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * Garante o bucket e CONFERE a visibilidade a cada uso (fail-closed):
 * bucket privado existente como público recusa operar — vale para todos
 * os privados, inclusive signed-certificates (antes fora da checagem).
 * Depois de criar, reconfere a flag antes de gravar/assinar qualquer coisa.
 */
async function ensureBucket(
  bucket: string,
  options: {
    public: boolean;
    mimeTypes?: readonly string[];
    fileSizeLimit?: number;
  }
) {
  const supabase = getSupabaseAdmin();
  const { data, error: getBucketError } = await supabase.storage.getBucket(bucket);
  if (getBucketError && getBucketError.status !== 404 && !/bucket not found/i.test(getBucketError.message)) {
    throw getBucketError;
  }
  if (data) {
    if (data.public !== options.public) {
      throw new Error(
        options.public
          ? `O armazenamento ${bucket} não está com a visibilidade esperada.`
          : `O armazenamento ${bucket} precisa ser privado antes de ser utilizado.`
      );
    }
    return supabase;
  }
  const { error } = await supabase.storage.createBucket(bucket, {
    public: options.public,
    allowedMimeTypes: options.mimeTypes ? [...options.mimeTypes] : undefined,
    fileSizeLimit: options.fileSizeLimit
      ? `${options.fileSizeLimit}B`
      : undefined,
  });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  const { data: createdBucket, error: bucketError } = await supabase.storage.getBucket(bucket);
  if (bucketError || !createdBucket || createdBucket.public !== options.public) {
    throw new Error(`Não foi possível confirmar a privacidade/visibilidade do armazenamento ${bucket}.`);
  }
  return supabase;
}

export function validateLearningAudio(input: {
  mimeType: string;
  size: number;
  bytes?: Uint8Array;
}) {
  // Chrome/A14 grava "audio/webm;codecs=opus": normaliza o parâmetro de
  // codec sem abrir mão da conferência de conteúdo abaixo.
  const mimeType = normalizeAudioMimeType(input.mimeType);
  if (!LEARNING_AUDIO_MIME_TYPES.includes(mimeType as (typeof LEARNING_AUDIO_MIME_TYPES)[number])) {
    return { valid: false as const, error: "Envie um áudio WebM, OGG, MP3, WAV ou MP4." };
  }
  if (!Number.isFinite(input.size) || input.size <= 0 || input.size > LEARNING_AUDIO_MAX_BYTES) {
    return { valid: false as const, error: "O áudio deve ter no máximo 15 MB." };
  }
  if (input.bytes && !matchesUploadContent(mimeType, input.bytes)) {
    return { valid: false as const, error: "O conteúdo do arquivo não corresponde ao formato de áudio informado." };
  }
  return { valid: true as const };
}

export function getLearningAudioObjectPath(value: string) {
  const normalized = value.trim();
  if (!normalized) throw new Error("Caminho de áudio inválido.");
  let objectPath = normalized;
  if (/^https?:\/\//i.test(normalized)) {
    const url = new URL(normalized);
    const storageOrigin = new URL(process.env.SUPABASE_URL || "").origin;
    const marker = `/storage/v1/object/public/${LEARNING_AUDIO_BUCKET}/`;
    if (url.origin !== storageOrigin || !url.pathname.startsWith(marker)) throw new Error("URL de áudio inválida.");
    objectPath = decodeURIComponent(url.pathname.slice(marker.length));
  } else if (objectPath.startsWith(`${LEARNING_AUDIO_BUCKET}/`)) {
    objectPath = objectPath.slice(LEARNING_AUDIO_BUCKET.length + 1);
  }
  if (!/^(student-attempt|teacher-feedback|teacher-listening)\/[1-9]\d*\/[a-zA-Z0-9-]+\.(webm|ogg|mp3|wav|mp4)$/.test(objectPath)) {
    throw new Error("Caminho de áudio inválido.");
  }
  return objectPath;
}

export async function createSignedLearningAudioUrl(value: string, expiresIn = 300) {
  const objectPath = getLearningAudioObjectPath(value);
  const supabase = await ensureBucket(LEARNING_AUDIO_BUCKET, {
    public: false,
    mimeTypes: LEARNING_AUDIO_MIME_TYPES,
    fileSizeLimit: LEARNING_AUDIO_MAX_BYTES,
  });
  const { data, error } = await supabase.storage
    .from(LEARNING_AUDIO_BUCKET)
    .createSignedUrl(objectPath, expiresIn);
  if (error || !data?.signedUrl) {
    throw error ?? new Error("Não foi possível gerar o link seguro do áudio.");
  }
  return data.signedUrl;
}

export async function uploadLearningAudio(
  ownerId: number,
  file: File,
  kind: "student-attempt" | "teacher-feedback" | "teacher-listening"
) {
  const mimeType = normalizeAudioMimeType(file.type);
  const validation = validateLearningAudio({
    mimeType,
    size: file.size,
  });
  if (!validation.valid) throw new UploadValidationError(validation.error, file.size > LEARNING_AUDIO_MAX_BYTES ? 413 : 400);
  if (kind !== "teacher-listening" && file.size > SPEAKING_AUDIO_MAX_BYTES) {
    throw new UploadValidationError("O áudio de Speaking deve ter no máximo 5 MB. Grave mais curto ou em formato comprimido.", 413);
  }
  const bytes = await readValidatedUpload(file, mimeType);
  const supabase = await ensureBucket(LEARNING_AUDIO_BUCKET, {
    public: false,
    mimeTypes: LEARNING_AUDIO_MIME_TYPES,
    fileSizeLimit: LEARNING_AUDIO_MAX_BYTES,
  });
  if (!Number.isSafeInteger(ownerId) || ownerId <= 0) throw new Error("Identidade do responsável pelo áudio inválida.");
  const extension = audioExtensionForMimeType(mimeType);
  const objectPath = `${kind}/${ownerId}/${contentHashName(bytes, extension)}`;
  const { error } = await supabase.storage
    .from(LEARNING_AUDIO_BUCKET)
    .upload(objectPath, bytes, {
      contentType: mimeType,
      cacheControl: "3600",
      upsert: false,
    });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  return { objectPath, url: `${LEARNING_AUDIO_BUCKET}/${objectPath}` };
}

/** Remove um áudio do bucket privado (exclusão pedida pelo próprio aluno). */
export async function deleteLearningAudio(value: string) {
  const objectPath = getLearningAudioObjectPath(value);
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(LEARNING_AUDIO_BUCKET).remove([objectPath]);
  if (error) throw error;
  return objectPath;
}

/**
 * Emite o PDF oficial do certificado em bucket PRIVADO. O valor retornado em
 * `url` é o caminho do objeto (ex.: `users/7/courses/3/<uuid>.pdf`) e deve ser
 * persistido em certificates.certificateUrl — nunca uma URL pública. O acesso
 * legítimo é feito pela rota de download, que gera URL assinada com expiração
 * (createSignedCertificatePdfUrl). PDFs assinados antigos continuam
 * legíveis pelo caminho persistido em certificates.signedPdfUrl.
 */
export async function uploadCertificatePdf(
  userId: number | null,
  courseId: number,
  bytes: Uint8Array
) {
  const supabase = await ensureBucket(CERTIFICATE_BUCKET, {
    public: false,
    mimeTypes: ["application/pdf"],
    fileSizeLimit: 5 * 1024 * 1024,
  });
  const ownerPath = userId == null ? `external/${crypto.randomUUID()}` : `users/${userId}`;
  const objectPath = `${ownerPath}/courses/${courseId}/${crypto.randomUUID()}.pdf`;
  const { error } = await supabase.storage
    .from(CERTIFICATE_BUCKET)
    .upload(objectPath, bytes, {
      contentType: "application/pdf",
      cacheControl: "31536000",
      upsert: false,
    });
  if (error) throw error;
  return { objectPath, url: objectPath };
}

/**
 * Resolve o caminho do objeto do PDF oficial a partir de qualquer formato
 * persistido: URL pública legada (`/storage/v1/object/public/certificates/...`),
 * caminho com prefixo do bucket (`certificates/...`) ou caminho do objeto
 * (`users/...` / `external/...`). Rejeita URLs externas e qualquer outro valor.
 */
export function getCertificateObjectPath(value: string) {
  const normalized = value.trim();
  if (!normalized) throw new Error("Caminho de certificado inválido.");
  if (/^https?:\/\//i.test(normalized)) {
    try {
      const url = new URL(normalized);
      const storageOrigin = new URL(process.env.SUPABASE_URL || "").origin;
      const marker = `/storage/v1/object/public/${CERTIFICATE_BUCKET}/`;
      if (url.origin !== storageOrigin || !url.pathname.startsWith(marker)) {
        throw new Error("URL de certificado inválida.");
      }
      return decodeURIComponent(url.pathname.slice(marker.length));
    } catch (error) {
      if (error instanceof Error && error.message === "URL de certificado inválida.") throw error;
      throw new Error("URL de certificado inválida.");
    }
  }
  const withoutBucket = normalized.startsWith(`${CERTIFICATE_BUCKET}/`)
    ? normalized.slice(CERTIFICATE_BUCKET.length + 1)
    : normalized;
  if (
    !/^(users\/\d+|external\/[a-zA-Z0-9-]+)\/courses\/\d+\/[a-zA-Z0-9-]+\.pdf$/.test(withoutBucket)
  ) {
    throw new Error("Caminho de certificado inválido.");
  }
  return withoutBucket;
}

export async function createSignedCertificatePdfUrl(value: string, expiresIn = 300) {
  const objectPath = getCertificateObjectPath(value);
  const supabase = await ensureBucket(CERTIFICATE_BUCKET, {
    public: false,
    mimeTypes: ["application/pdf"],
    fileSizeLimit: 5 * 1024 * 1024,
  });
  const { data, error } = await supabase.storage
    .from(CERTIFICATE_BUCKET)
    .createSignedUrl(objectPath, expiresIn);
  if (error || !data?.signedUrl) {
    throw error ?? new Error("Não foi possível gerar o link seguro do certificado.");
  }
  return data.signedUrl;
}

type CertificateStorageTarget = {
  bucket: typeof CERTIFICATE_BUCKET | typeof SIGNED_CERTIFICATE_BUCKET;
  objectPath: string;
};

type CertificateStorageReferences = {
  certificateUrl?: string | null;
  signedPdfUrl?: string | null;
};

function getPublicCertificateObjectPath(value?: string | null) {
  if (!value) return null;
  const normalized = value.trim();
  if (!normalized) return null;
  if (!/^https?:\/\//i.test(normalized)) {
    return normalized.startsWith("users/") || normalized.startsWith("external/")
      ? normalized
      : null;
  }

  try {
    const pathname = new URL(normalized).pathname;
    const marker = `/storage/v1/object/public/${CERTIFICATE_BUCKET}/`;
    const markerIndex = pathname.indexOf(marker);
    return markerIndex >= 0
      ? decodeURIComponent(pathname.slice(markerIndex + marker.length))
      : null;
  } catch {
    return null;
  }
}

function getPrivateCertificateObjectPath(value?: string | null) {
  if (!value) return null;
  const normalized = value.trim();
  if (!normalized || /^https?:\/\//i.test(normalized) || normalized.startsWith("/")) {
    return null;
  }
  return normalized;
}

/**
 * Retorna somente caminhos cuja origem e bucket são reconhecidos. URLs externas
 * ou legadas são ignoradas para evitar remover arquivos que não pertencem à plataforma.
 */
export function getCertificatePdfStorageTargets(
  references: CertificateStorageReferences
): CertificateStorageTarget[] {
  const targets: CertificateStorageTarget[] = [];
  const originalPdf = getPublicCertificateObjectPath(references.certificateUrl);
  const signedPdf = getPrivateCertificateObjectPath(references.signedPdfUrl);

  if (originalPdf) {
    targets.push({ bucket: CERTIFICATE_BUCKET, objectPath: originalPdf });
  }
  if (signedPdf) {
    targets.push({ bucket: SIGNED_CERTIFICATE_BUCKET, objectPath: signedPdf });
  }

  return targets;
}

async function removeCertificatePdfObject(target: CertificateStorageTarget) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage.from(target.bucket).remove([target.objectPath]);
  if (error) throw error;
}

/**
 * Remove os arquivos reconhecidos de um certificado sem bloquear a exclusão do registro
 * quando um objeto histórico já não existe ou o armazenamento falha momentaneamente.
 */
export async function deleteCertificatePdfFiles(
  references: CertificateStorageReferences,
  removeObject: (target: CertificateStorageTarget) => Promise<void> = removeCertificatePdfObject
) {
  const targets = getCertificatePdfStorageTargets(references);
  const results = await Promise.allSettled(targets.map(target => removeObject(target)));
  const removed = results.filter(result => result.status === "fulfilled").length;
  const failed = results.length - removed;

  return {
    attempted: targets.length,
    removed,
    failed,
  };
}

export async function createSignedCertificateUrl(
  objectPath: string,
  expiresIn = 300
) {
  const supabase = await ensureBucket(SIGNED_CERTIFICATE_BUCKET, {
    public: false,
    mimeTypes: ["application/pdf"],
    fileSizeLimit: SIGNED_CERTIFICATE_MAX_BYTES,
  });
  const { data, error } = await supabase.storage
    .from(SIGNED_CERTIFICATE_BUCKET)
    .createSignedUrl(objectPath, expiresIn);
  if (error || !data?.signedUrl)
    throw (
      error ?? new Error("Não foi possível gerar o link seguro do certificado.")
    );
  return data.signedUrl;
}
