import { createClient } from "@supabase/supabase-js";
import { matchesUploadContent, readValidatedUpload, UploadValidationError } from "@/lib/upload-content";

export const LEARNING_AUDIO_BUCKET = "learning-audio";
export const CERTIFICATE_BUCKET = "certificates";
export const SIGNED_CERTIFICATE_BUCKET = "signed-certificates";
export const SIGNED_CERTIFICATE_MAX_BYTES = 5 * 1024 * 1024;
export const CERTIFICATE_TEMPLATE_BUCKET = "certificate-templates";
export const CERTIFICATE_TEMPLATE_MAX_BYTES = 10 * 1024 * 1024;
export const CERTIFICATE_TEMPLATE_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;
export const LEARNING_AUDIO_MAX_BYTES = 15 * 1024 * 1024;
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
  if (getBucketError && getBucketError.status !== 404) throw getBucketError;
  if (data) {
    if (bucket === LEARNING_AUDIO_BUCKET && data.public) {
      throw new Error("O armazenamento de áudios precisa ser privado antes de ser utilizado.");
    }
    if (bucket === CERTIFICATE_BUCKET && data.public) {
      throw new Error("O armazenamento de certificados precisa ser privado antes de ser utilizado.");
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
  if (bucket === LEARNING_AUDIO_BUCKET || bucket === CERTIFICATE_BUCKET) {
    const { data: createdBucket, error: bucketError } = await supabase.storage.getBucket(bucket);
    if (bucketError || !createdBucket || createdBucket.public) {
      throw new Error(
        bucket === LEARNING_AUDIO_BUCKET
          ? "Não foi possível confirmar a privacidade do armazenamento de áudios."
          : "Não foi possível confirmar a privacidade do armazenamento de certificados."
      );
    }
  }
  return supabase;
}

export function validateLearningAudio(input: {
  mimeType: string;
  size: number;
  bytes?: Uint8Array;
}) {
  if (!LEARNING_AUDIO_MIME_TYPES.includes(input.mimeType as (typeof LEARNING_AUDIO_MIME_TYPES)[number])) {
    return { valid: false as const, error: "Envie um áudio WebM, OGG, MP3, WAV ou MP4." };
  }
  if (!Number.isFinite(input.size) || input.size <= 0 || input.size > LEARNING_AUDIO_MAX_BYTES) {
    return { valid: false as const, error: "O áudio deve ter no máximo 15 MB." };
  }
  if (input.bytes && !matchesUploadContent(input.mimeType, input.bytes)) {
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
  const validation = validateLearningAudio({
    mimeType: file.type,
    size: file.size,
  });
  if (!validation.valid) throw new UploadValidationError(validation.error, file.size > LEARNING_AUDIO_MAX_BYTES ? 413 : 400);
  const bytes = await readValidatedUpload(file, file.type);
  const supabase = await ensureBucket(LEARNING_AUDIO_BUCKET, {
    public: false,
    mimeTypes: LEARNING_AUDIO_MIME_TYPES,
    fileSizeLimit: LEARNING_AUDIO_MAX_BYTES,
  });
  if (!Number.isSafeInteger(ownerId) || ownerId <= 0) throw new Error("Identidade do responsável pelo áudio inválida.");
  const extension =
    file.type === "audio/mpeg" ? "mp3" : file.type.split("/")[1] || "bin";
  const objectPath = `${kind}/${ownerId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(LEARNING_AUDIO_BUCKET)
    .upload(objectPath, bytes, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });
  if (error) throw error;
  return { objectPath, url: `${LEARNING_AUDIO_BUCKET}/${objectPath}` };
}

/**
 * Emite o PDF oficial do certificado em bucket PRIVADO. O valor retornado em
 * `url` é o caminho do objeto (ex.: `users/7/courses/3/<uuid>.pdf`) e deve ser
 * persistido em certificates.certificateUrl — nunca uma URL pública. O acesso
 * legítimo é feito pela rota de download, que gera URL assinada com expiração
 * (createSignedCertificatePdfUrl), no mesmo padrão do PDF assinado, cujo
 * caminho é persistido em certificates.signedPdfUrl.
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

export function validateCertificateTemplate(input: {
  mimeType: string;
  size: number;
  fileName?: string;
}) {
  const fileName = input.fileName?.toLowerCase() ?? "";
  const isPdf =
    input.mimeType === "application/pdf" ||
    (input.mimeType === "application/octet-stream" &&
      fileName.endsWith(".pdf"));
  const isPng =
    input.mimeType === "image/png" ||
    (input.mimeType === "application/octet-stream" &&
      fileName.endsWith(".png"));
  const isDocx =
    input.mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    (input.mimeType === "application/octet-stream" &&
      fileName.endsWith(".docx"));
  if (!isPdf && !isPng && !isDocx)
    return {
      valid: false as const,
      error: "Envie um modelo de certificado em PDF, PNG ou DOCX.",
    };
  if (
    !Number.isFinite(input.size) ||
    input.size <= 0 ||
    input.size > CERTIFICATE_TEMPLATE_MAX_BYTES
  ) {
    return {
      valid: false as const,
      error: "O modelo de certificado deve ter no máximo 10 MB.",
    };
  }
  return { valid: true as const };
}

export async function uploadCertificateTemplate(adminId: number, file: File) {
  const validation = validateCertificateTemplate({
    mimeType: file.type,
    size: file.size,
    fileName: file.name,
  });
  if (!validation.valid) throw new UploadValidationError(validation.error, file.size > CERTIFICATE_TEMPLATE_MAX_BYTES ? 413 : 400);
  const mimeType = file.type === "application/octet-stream"
    ? file.name.toLowerCase().endsWith(".png") ? "image/png"
      : file.name.toLowerCase().endsWith(".docx") ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : "application/pdf"
    : file.type;
  const bytes = await readValidatedUpload(file, mimeType);
  const supabase = await ensureBucket(CERTIFICATE_TEMPLATE_BUCKET, {
    public: false,
    mimeTypes: CERTIFICATE_TEMPLATE_MIME_TYPES,
    fileSizeLimit: CERTIFICATE_TEMPLATE_MAX_BYTES,
  });
  const extension = mimeType === "image/png" ? "png"
    : mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ? "docx" : "pdf";
  const objectPath = `admin/${adminId}/templates/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(CERTIFICATE_TEMPLATE_BUCKET)
    .upload(objectPath, bytes, {
      contentType: mimeType,
      cacheControl: "31536000",
      upsert: false,
    });
  if (error) throw error;
  return {
    objectPath,
    mimeType:
      extension === "png"
        ? "image/png"
        : extension === "docx"
          ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          : "application/pdf",
  };
}

export async function downloadCertificateTemplate(objectPath: string) {
  if (objectPath.startsWith("/manus-storage/") || /^https?:\/\//i.test(objectPath)) {
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
    const url = objectPath.startsWith("http") ? objectPath : `${baseUrl}${objectPath}`;
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Não foi possível carregar o modelo de certificado (${response.status}).`);
    }
    return new Uint8Array(await response.arrayBuffer());
  }
  const supabase = await ensureBucket(CERTIFICATE_TEMPLATE_BUCKET, {
    public: false,
    mimeTypes: CERTIFICATE_TEMPLATE_MIME_TYPES,
    fileSizeLimit: CERTIFICATE_TEMPLATE_MAX_BYTES,
  });
  const { data, error } = await supabase.storage
    .from(CERTIFICATE_TEMPLATE_BUCKET)
    .download(objectPath);
  if (error || !data)
    throw (
      error ?? new Error("Não foi possível carregar o modelo de certificado.")
    );
  return new Uint8Array(await data.arrayBuffer());
}

export function validateSignedCertificate(input: {
  mimeType: string;
  size: number;
  fileName?: string;
}) {
  const fileName = input.fileName?.toLowerCase() ?? "";
  const isPdf =
    input.mimeType === "application/pdf" ||
    (input.mimeType === "application/octet-stream" &&
      fileName.endsWith(".pdf"));
  if (!isPdf)
    return {
      valid: false as const,
      error:
        "Envie um arquivo PDF assinado pelo gov.br ou assinado manualmente.",
    };
  if (
    !Number.isFinite(input.size) ||
    input.size <= 0 ||
    input.size > SIGNED_CERTIFICATE_MAX_BYTES
  ) {
    return {
      valid: false as const,
      error: "O certificado assinado deve ter no máximo 5 MB.",
    };
  }
  return { valid: true as const };
}

/**
 * Guarda o PDF assinado em bucket privado. O valor retornado em `objectPath`
 * deve ser persistido em certificates.signedPdfUrl; uma URL pública nunca é
 * criada para o documento assinado.
 */
export async function uploadSignedCertificatePdf(
  adminId: number,
  certificateId: number,
  file: File
) {
  const validation = validateSignedCertificate({
    mimeType: file.type,
    size: file.size,
    fileName: file.name,
  });
  if (!validation.valid) throw new UploadValidationError(validation.error, file.size > SIGNED_CERTIFICATE_MAX_BYTES ? 413 : 400);
  const bytes = await readValidatedUpload(file, "application/pdf");
  const supabase = await ensureBucket(SIGNED_CERTIFICATE_BUCKET, {
    public: false,
    mimeTypes: ["application/pdf"],
    fileSizeLimit: SIGNED_CERTIFICATE_MAX_BYTES,
  });
  const objectPath = `admin/${adminId}/certificates/${certificateId}/${crypto.randomUUID()}.pdf`;
  const { error } = await supabase.storage
    .from(SIGNED_CERTIFICATE_BUCKET)
    .upload(objectPath, bytes, {
      contentType: "application/pdf",
      cacheControl: "31536000",
      upsert: false,
    });
  if (error) throw error;
  return { objectPath };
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
