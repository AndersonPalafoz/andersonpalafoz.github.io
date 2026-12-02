import { unzipSync } from "fflate";

export class UploadValidationError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "UploadValidationError";
  }
}

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0) {
  return signature.every((value, index) => bytes[offset + index] === value);
}

function hasDocxStructure(bytes: Uint8Array) {
  if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return false;
  const required = new Set(["[Content_Types].xml", "word/document.xml"]);
  let entries = 0;
  let uncompressedSize = 0;
  try {
    unzipSync(bytes, {
      filter(entry) {
        entries++;
        uncompressedSize += entry.originalSize;
        if (entries > 1000 || uncompressedSize > 50 * 1024 * 1024) throw new Error("Arquivo excede limites de descompactação.");
        required.delete(entry.name);
        return false;
      },
    });
    return entries > 0 && required.size === 0;
  } catch {
    return false;
  }
}

export function matchesUploadContent(mimeType: string, bytes: Uint8Array) {
  switch (mimeType) {
    case "image/jpeg": return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "image/png": return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/gif": return startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) || startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    case "image/webp": return startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8);
    case "audio/webm": return startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
    case "audio/ogg": return startsWith(bytes, [0x4f, 0x67, 0x67, 0x53]);
    case "audio/mpeg": return startsWith(bytes, [0x49, 0x44, 0x33]) || (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
    case "audio/wav": return startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x41, 0x56, 0x45], 8);
    case "audio/mp4": return bytes.length >= 12 && startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4);
    case "application/pdf": return startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document": return hasDocxStructure(bytes);
    default: return false;
  }
}

export async function readValidatedUpload(file: File, mimeType: string) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesUploadContent(mimeType, bytes)) {
    throw new UploadValidationError("O conteúdo do arquivo não corresponde ao formato informado.");
  }
  return bytes;
}
