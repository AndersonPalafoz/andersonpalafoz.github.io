import { describe, expect, it } from "vitest";
import { stripImageMetadata } from "./image-metadata";

// Lote 4: EXIF/GPS fora do avatar sem re-encodar (pixels intactos).
function jpegSegment(marker: number, payload: number[]): number[] {
  const length = payload.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...payload];
}

function exifPayload(orientation: number): number[] {
  // "Exif\0\0" + TIFF LE com Orientation e um GPS IFD pointer qualquer.
  return [
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x02, 0x00,
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00,
    0x25, 0x88, 0x04, 0x00, 0x01, 0x00, 0x00, 0x00, 0x40, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
  ];
}

const SOS_AND_DATA = [0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x11, 0x22, 0xff, 0xd9];

describe("stripImageMetadata JPEG", () => {
  it("remove EXIF/GPS e comentário, mantém dados da imagem", () => {
    const jpeg = new Uint8Array([
      0xff, 0xd8,
      ...jpegSegment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0x00]), // APP0 JFIF
      ...jpegSegment(0xe1, exifPayload(1)), // APP1 EXIF+GPS
      ...jpegSegment(0xfe, [..."segredo".split("").map((c) => c.charCodeAt(0))]), // COM
      ...SOS_AND_DATA,
    ]);
    const stripped = stripImageMetadata(jpeg, "image/jpeg");
    const text = String.fromCharCode(...stripped);
    expect(text).not.toContain("Exif");
    expect(text).not.toContain("segredo");
    expect(text).toContain("JFIF");
    expect([...stripped.slice(-SOS_AND_DATA.length)]).toEqual(SOS_AND_DATA);
  });

  it("preserva Orientation != 1 com EXIF mínimo, sem GPS", () => {
    const jpeg = new Uint8Array([
      0xff, 0xd8,
      ...jpegSegment(0xe1, exifPayload(6)),
      ...SOS_AND_DATA,
    ]);
    const stripped = stripImageMetadata(jpeg, "image/jpeg");
    // EXIF mínimo: 1 entrada; ponteiro GPS (0x8825) fora.
    expect(stripped.byteLength).toBeLessThan(jpeg.byteLength);
    const hex = [...stripped].map((b) => b.toString(16).padStart(2, "0")).join("");
    expect(hex).not.toContain("2588");
    expect(hex).toContain("120103000100000006000000");
  });
});

describe("stripImageMetadata PNG/WebP", () => {
  function pngChunk(type: string, data: number[]): number[] {
    const length = data.length;
    return [
      length >> 24, length >> 16, length >> 8, length,
      ...type.split("").map((c) => c.charCodeAt(0)),
      ...data,
      0, 0, 0, 0, // CRC (não conferido aqui)
    ];
  }

  it("remove eXIf/tEXt do PNG e mantém IHDR/IDAT/IEND", () => {
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ...pngChunk("IHDR", new Array(13).fill(0)),
      ...pngChunk("eXIf", [1, 2, 3, 4]),
      ...pngChunk("tEXt", [..."GPS".split("").map((c) => c.charCodeAt(0))]),
      ...pngChunk("IDAT", [9, 9]),
      ...pngChunk("IEND", []),
    ]);
    const stripped = stripImageMetadata(png, "image/png");
    const text = String.fromCharCode(...stripped);
    expect(text).not.toContain("eXIf");
    expect(text).not.toContain("tEXt");
    expect(text).toContain("IHDR");
    expect(text).toContain("IDAT");
    expect(text).toContain("IEND");
  });

  it("remove EXIF/XMP do WebP e limpa flags do VP8X", () => {
    const chunk = (type: string, data: number[]) => {
      const padded = data.length % 2 ? [...data, 0] : data;
      return [
        ...type.split("").map((c) => c.charCodeAt(0)),
        data.length, 0, 0, 0,
        ...padded,
      ];
    };
    const body = [
      ..."WEBP".split("").map((c) => c.charCodeAt(0)),
      ...chunk("VP8X", [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0]), // flags EXIF|XMP
      ...chunk("EXIF", [1, 2, 3, 4]),
      ...chunk("VP8 ", [5, 6]),
    ];
    const webp = new Uint8Array([
      ..."RIFF".split("").map((c) => c.charCodeAt(0)),
      body.length, 0, 0, 0,
      ...body,
    ]);
    const stripped = stripImageMetadata(webp, "image/webp");
    const text = String.fromCharCode(...stripped);
    expect(text).not.toContain("EXIF");
    expect(text).toContain("VP8 ");
    // VP8X flags zeradas e tamanho RIFF consistente.
    const vp8xAt = text.indexOf("VP8X");
    expect(stripped[vp8xAt + 8]).toBe(0);
    expect(stripped[4] | (stripped[5] << 8)).toBe(stripped.byteLength - 8);
  });

  it("formato desconhecido devolve os bytes como vieram", () => {
    const bytes = new Uint8Array([1, 2, 3]);
    expect(stripImageMetadata(bytes, "image/gif")).toBe(bytes);
  });
});
