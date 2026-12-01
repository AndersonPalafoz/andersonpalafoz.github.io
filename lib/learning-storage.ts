import { createClient } from "@supabase/supabase-js";
import { unzipSync } from "fflate";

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
  const { data } = await supabase.storage.getBucket(bucket);
  if (data) {
    if (bucket === LEARNING_AUDIO_BUCKET && data.public) {
      const { error } = await supabase.storage.updateBucket(bucket, {
        public: false,
        allowedMimeTypes: options.mimeTypes ? [...options.mimeTypes] : undefined,
        fileSizeLimit: options.fileSizeLimit ? `${options.fileSizeLimit}B` : undefined,
      });
      if (error) throw error;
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
  return supabase;
}

function hasAudioSignature(mimeType: string, bytes: Uint8Array) {
  const startsWith = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  switch (mimeType) {
    case "audio/webm": return startsWith(0x1a, 0x45, 0xdf, 0xa3);
    case "audio/ogg": return startsWith(0x4f, 0x67, 0x67, 0x53);
    case "audio/mpeg": return startsWith(0x49, 0x44, 0x33) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
    case "audio/wav": return startsWith(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x41 && bytes[10] === 0x56 && bytes[11] === 0x45;
    case "audio/mp4": return bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
    default: return false;
  }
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
  if (input.bytes && !hasAudioSignature(input.mimeType, input.bytes)) {
    return { valid: false as const, error: "O conteúdo do arquivo não corresponde ao formato de áudio informado." };
  }
  return { valid: true as const };
}

function getLearningAudioObjectPath(value: string) {
  const normalized = value.trim();
  if (!normalized) throw new Error("Caminho de áudio inválido.");
  if (!/^https?:\/\//i.test(normalized)) return normalized;

  const marker = `/storage/v1/object/public/${LEARNING_AUDIO_BUCKET}/`;
  const pathname = new URL(normalized).pathname;
  const markerIndex = pathname.indexOf(marker);
  if (markerIndex < 0) throw new Error("URL de áudio inválida.");
  return decodeURIComponent(pathname.slice(markerIndex + marker.length));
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
  if (!validation.valid) throw new Error(validation.error);
  const supabase = await ensureBucket(LEARNING_AUDIO_BUCKET, {
    public: true,
    mimeTypes: LEARNING_AUDIO_MIME_TYPES,
    fileSizeLimit: LEARNING_AUDIO_MAX_BYTES,
  });
  const extension =
    file.type === "audio/mpeg" ? "mp3" : file.type.split("/")[1] || "bin";
  const objectPath = `${kind}/${ownerId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(LEARNING_AUDIO_BUCKET)
    .upload(objectPath, new Uint8Array(await file.arrayBuffer()), {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });
  if (error) throw error;
  const { data } = supabase.storage
    .from(LEARNING_AUDIO_BUCKET)
    .getPublicUrl(objectPath);
  return { objectPath, url: data.publicUrl };
}

export async function uploadCertificatePdf(
  userId: number | null,
  courseId: number,
  bytes: Uint8Array
) {
  const supabase = await ensureBucket(CERTIFICATE_BUCKET, {
    public: true,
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
  const { data } = supabase.storage
    .from(CERTIFICATE_BUCKET)
    .getPublicUrl(objectPath);
  return { objectPath, url: data.publicUrl };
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
  if (!validation.valid) throw new Error(validation.error);
  const supabase = await ensureBucket(CERTIFICATE_TEMPLATE_BUCKET, {
    public: false,
    mimeTypes: CERTIFICATE_TEMPLATE_MIME_TYPES,
    fileSizeLimit: CERTIFICATE_TEMPLATE_MAX_BYTES,
  });
  const fileName = file.name.toLowerCase();
  const extension =
    file.type === "image/png" || fileName.endsWith(".png")
      ? "png"
      : file.type ===
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
          fileName.endsWith(".docx")
        ? "docx"
        : "pdf";
  const objectPath = `admin/${adminId}/templates/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(CERTIFICATE_TEMPLATE_BUCKET)
    .upload(objectPath, new Uint8Array(await file.arrayBuffer()), {
      contentType:
        file.type === "application/octet-stream"
          ? extension === "png"
            ? "image/png"
            : extension === "docx"
              ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              : "application/pdf"
          : file.type,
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
  if (!validation.valid) throw new Error(validation.error);
  const supabase = await ensureBucket(SIGNED_CERTIFICATE_BUCKET, {
    public: false,
    mimeTypes: ["application/pdf"],
    fileSizeLimit: SIGNED_CERTIFICATE_MAX_BYTES,
  });
  const objectPath = `admin/${adminId}/certificates/${certificateId}/${crypto.randomUUID()}.pdf`;
  const { error } = await supabase.storage
    .from(SIGNED_CERTIFICATE_BUCKET)
    .upload(objectPath, new Uint8Array(await file.arrayBuffer()), {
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
