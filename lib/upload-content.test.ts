import { beforeEach, describe, expect, it, vi } from "vitest";
import { strToU8, zipSync } from "fflate";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getBucket: vi.fn(),
  from: vi.fn(),
  upload: vi.fn(),
  getPublicUrl: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));

import { matchesUploadContent, UploadValidationError } from "@/lib/upload-content";
import { uploadAvatar, AVATAR_MAX_BYTES } from "@/lib/avatar";
import { uploadEducationalImage } from "@/lib/media-image";
import { uploadCertificateTemplate, uploadLearningAudio, uploadSignedCertificatePdf } from "@/lib/learning-storage";

const signatures: [string, number[]][] = [
  ["image/jpeg", [0xff, 0xd8, 0xff, 0xe0]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ["image/gif", [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]],
  ["image/webp", [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]],
  ["audio/webm", [0x1a, 0x45, 0xdf, 0xa3]],
  ["audio/ogg", [0x4f, 0x67, 0x67, 0x53]],
  ["audio/mpeg", [0x49, 0x44, 0x33]],
  ["audio/wav", [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]],
  ["audio/mp4", [0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70, 0, 0, 0, 0]],
  ["application/pdf", [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]],
];
const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const docx = zipSync({ "[Content_Types].xml": strToU8("<Types/>"), "word/document.xml": strToU8("<document/>") });

function file(bytes: Uint8Array | number[], name: string, type: string) {
  return new File([Buffer.from(bytes)], name, { type });
}

describe("verificação de conteúdo em uploads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SUPABASE_URL", "https://storage.example.com");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only");
    mocks.getBucket.mockResolvedValue({ data: { public: false } });
    mocks.from.mockReturnValue({ upload: mocks.upload, getPublicUrl: mocks.getPublicUrl });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.getPublicUrl.mockReturnValue({ data: { publicUrl: "https://storage.example.com/file" } });
    mocks.createClient.mockReturnValue({ storage: { getBucket: mocks.getBucket, from: mocks.from } });
  });

  it.each(signatures)("reconhece assinatura %s e rejeita conteúdo disfarçado", (mimeType, signature) => {
    expect(matchesUploadContent(mimeType, new Uint8Array(signature))).toBe(true);
    expect(matchesUploadContent(mimeType, strToU8("<script>alert(1)</script>"))).toBe(false);
    expect(matchesUploadContent(mimeType, new Uint8Array())).toBe(false);
  });

  it("reconhece a estrutura DOCX e rejeita ZIP comum ou incompleto", () => {
    expect(matchesUploadContent(docxMime, docx)).toBe(true);
    expect(matchesUploadContent(docxMime, zipSync({ "outro.txt": strToU8("teste") }))).toBe(false);
    expect(matchesUploadContent(docxMime, docx.subarray(0, 12))).toBe(false);
  });

  it.each([
    ["avatar", (f: File) => uploadAvatar(1, f), "image/png", "foto.png"],
    ["imagem", (f: File) => uploadEducationalImage(1, f, "assessment"), "image/png", "imagem.png"],
    ["áudio", (f: File) => uploadLearningAudio(1, f, "student-attempt"), "audio/webm", "audio.webm"],
    ["PDF assinado", (f: File) => uploadSignedCertificatePdf(1, 2, f), "application/pdf", "certificado.pdf"],
    ["modelo PDF", (f: File) => uploadCertificateTemplate(1, f), "application/pdf", "modelo.pdf"],
    ["modelo DOCX", (f: File) => uploadCertificateTemplate(1, f), docxMime, "modelo.docx"],
  ] as const)("rejeita %s disfarçado antes de acessar o armazenamento", async (_label, upload, type, name) => {
    await expect(upload(file(strToU8("conteúdo inválido"), name, type))).rejects.toBeInstanceOf(UploadValidationError);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it.each([
    ["avatar", (f: File) => uploadAvatar(1, f), signatures[1][0], signatures[1][1], "foto.png"],
    ["imagem", (f: File) => uploadEducationalImage(1, f, "assessment"), signatures[1][0], signatures[1][1], "imagem.png"],
    ["áudio", (f: File) => uploadLearningAudio(1, f, "student-attempt"), signatures[4][0], signatures[4][1], "audio.webm"],
    ["PDF assinado", (f: File) => uploadSignedCertificatePdf(1, 2, f), signatures[9][0], signatures[9][1], "certificado.pdf"],
    ["modelo DOCX", (f: File) => uploadCertificateTemplate(1, f), docxMime, docx, "modelo.docx"],
    ["modelo PDF genérico", (f: File) => uploadCertificateTemplate(1, f), "application/octet-stream", signatures[9][1], "modelo.pdf"],
  ] as const)("armazena os bytes verificados de %s", async (_label, upload, type, content, name) => {
    const bytes = new Uint8Array(content);
    await upload(file(bytes, name, type));
    expect(mocks.upload).toHaveBeenCalledOnce();
    expect(mocks.upload.mock.calls[0][1]).toEqual(bytes);
  });

  it("não confunde a extensão do nome com o MIME verificado", async () => {
    await uploadCertificateTemplate(1, file(signatures[9][1], "modelo.png", "application/pdf"));
    expect(mocks.upload.mock.calls[0][0]).toMatch(/\.pdf$/);
    expect(mocks.upload.mock.calls[0][2].contentType).toBe("application/pdf");
  });

  it("rejeita arquivo acima do limite antes de ler os bytes ou acessar armazenamento", async () => {
    const oversized = file(new Uint8Array(AVATAR_MAX_BYTES + 1), "foto.png", "image/png");
    const read = vi.spyOn(oversized, "arrayBuffer");
    await expect(uploadAvatar(1, oversized)).rejects.toMatchObject({ status: 413 });
    expect(read).not.toHaveBeenCalled();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
});
