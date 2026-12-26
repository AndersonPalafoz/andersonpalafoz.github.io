/**
 * Remove metadados de imagem enviada (EXIF/GPS, XMP, comentários, texto)
 * sem re-encodar: os pixels ficam bit a bit iguais, só os segmentos/chunks
 * de metadado saem. Foto de celular carrega GPS no EXIF — em avatar de
 * aluno (inclusive menor) isso nunca pode ir para o storage.
 *
 * JPEG: remove APP1 (EXIF/XMP), APP2 (ICC/FlashPix), APP12/APP13/APP14?
 * (APP14 Adobe afeta interpretação de cor CMYK — mantém), COM. Se o EXIF
 * tinha Orientation != 1, grava um EXIF mínimo só com Orientation, para a
 * foto não deitar ao perder o EXIF original.
 * PNG: remove eXIf, tEXt, iTXt, zTXt, tIME.
 * WebP: remove chunks EXIF/XMP e limpa as flags correspondentes no VP8X.
 * Formato não reconhecido ou estrutura quebrada: devolve os bytes como
 * vieram (a validação de magic bytes já rodou antes; aqui não é barreira).
 */

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    merged.set(part, offset);
    offset += part.byteLength;
  }
  return merged;
}

/** Orientation (tag 0x0112) do EXIF de um segmento APP1, ou null. */
function jpegExifOrientation(segment: Uint8Array): number | null {
  // segment: "Exif\0\0" + TIFF
  if (segment.byteLength < 14) return null;
  const header = String.fromCharCode(...segment.slice(0, 6));
  if (header !== "Exif\0\0") return null;
  const tiff = segment.slice(6);
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const littleEndian = tiff[0] === 0x49 && tiff[1] === 0x49;
  const bigEndian = tiff[0] === 0x4d && tiff[1] === 0x4d;
  if (!littleEndian && !bigEndian) return null;
  if (view.getUint16(2, littleEndian) !== 42) return null;
  const ifdOffset = view.getUint32(4, littleEndian);
  if (ifdOffset + 2 > tiff.byteLength) return null;
  const entries = view.getUint16(ifdOffset, littleEndian);
  for (let i = 0; i < entries; i++) {
    const at = ifdOffset + 2 + i * 12;
    if (at + 12 > tiff.byteLength) return null;
    if (view.getUint16(at, littleEndian) === 0x0112) {
      const value = view.getUint16(at + 8, littleEndian);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

/** Segmento APP1 com EXIF mínimo: só Orientation, nada mais. */
function minimalExifSegment(orientation: number): Uint8Array {
  // "Exif\0\0" + TIFF little-endian, IFD0 com 1 entrada (Orientation SHORT)
  const payload = new Uint8Array([
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif\0\0
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, // II, 42, IFD0 em 8
    0x01, 0x00, // 1 entrada
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, // próximo IFD: nenhum
  ]);
  const length = payload.byteLength + 2;
  return concat([new Uint8Array([0xff, 0xe1, length >> 8, length & 0xff]), payload]);
}

function stripJpeg(bytes: Uint8Array): Uint8Array {
  if (bytes.byteLength < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const parts: Uint8Array[] = [bytes.slice(0, 2)];
  let orientation: number | null = null;
  let offset = 2;
  while (offset + 4 <= bytes.byteLength) {
    if (bytes[offset] !== 0xff) return bytes; // estrutura inesperada: não mexe
    const marker = bytes[offset + 1];
    // SOS: daqui em diante é dado de imagem comprimido, copia o resto.
    if (marker === 0xda) {
      parts.push(bytes.slice(offset));
      offset = bytes.byteLength;
      break;
    }
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2 || offset + 2 + length > bytes.byteLength) return bytes;
    const segment = bytes.slice(offset, offset + 2 + length);
    const isApp1 = marker === 0xe1;
    const isApp2 = marker === 0xe2;
    const isApp12Or13 = marker === 0xec || marker === 0xed;
    const isComment = marker === 0xfe;
    if (isApp1) {
      orientation = orientation ?? jpegExifOrientation(segment.slice(4));
    } else if (!isApp2 && !isApp12Or13 && !isComment) {
      parts.push(segment);
    }
    offset += 2 + length;
  }
  if (offset < bytes.byteLength) parts.push(bytes.slice(offset));
  if (orientation && orientation !== 1) {
    parts.splice(1, 0, minimalExifSegment(orientation));
  }
  return concat(parts);
}

const PNG_DROP_CHUNKS = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);

function stripPng(bytes: Uint8Array): Uint8Array {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.byteLength < 8 || !signature.every((value, index) => bytes[index] === value)) return bytes;
  const parts: Uint8Array[] = [bytes.slice(0, 8)];
  let offset = 8;
  while (offset + 12 <= bytes.byteLength) {
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 4);
    const length = view.getUint32(0);
    const type = String.fromCharCode(...bytes.slice(offset + 4, offset + 8));
    const chunkEnd = offset + 12 + length;
    if (chunkEnd > bytes.byteLength) return bytes;
    if (!PNG_DROP_CHUNKS.has(type)) parts.push(bytes.slice(offset, chunkEnd));
    offset = chunkEnd;
    if (type === "IEND") break;
  }
  if (offset < bytes.byteLength) parts.push(bytes.slice(offset));
  return concat(parts);
}

function stripWebp(bytes: Uint8Array): Uint8Array {
  const riff = String.fromCharCode(...bytes.slice(0, 4));
  const webp = String.fromCharCode(...bytes.slice(8, 12));
  if (bytes.byteLength < 12 || riff !== "RIFF" || webp !== "WEBP") return bytes;
  const chunks: Uint8Array[] = [];
  let offset = 12;
  while (offset + 8 <= bytes.byteLength) {
    const type = String.fromCharCode(...bytes.slice(offset, offset + 4));
    const view = new DataView(bytes.buffer, bytes.byteOffset + offset + 4, 4);
    const length = view.getUint32(0, true);
    const chunkEnd = offset + 8 + length + (length % 2);
    if (chunkEnd > bytes.byteLength) return bytes;
    if (type !== "EXIF" && type !== "XMP ") {
      const chunk = bytes.slice(offset, chunkEnd);
      if (type === "VP8X" && chunk.byteLength >= 9) {
        // Limpa flags de EXIF (0x08) e XMP (0x04) do VP8X.
        chunk[8] &= ~(0x08 | 0x04);
      }
      chunks.push(chunk);
    }
    offset = chunkEnd;
  }
  const body = concat([new TextEncoder().encode("WEBP"), ...chunks]);
  const header = new Uint8Array(8);
  header.set(new TextEncoder().encode("RIFF"), 0);
  new DataView(header.buffer).setUint32(4, body.byteLength, true);
  return concat([header, body]);
}

export function stripImageMetadata(bytes: Uint8Array, mimeType: string): Uint8Array {
  switch (mimeType) {
    case "image/jpeg":
      return stripJpeg(bytes);
    case "image/png":
      return stripPng(bytes);
    case "image/webp":
      return stripWebp(bytes);
    default:
      return bytes;
  }
}
