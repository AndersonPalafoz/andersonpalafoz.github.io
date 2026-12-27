import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchMaterialBytes,
  fetchMaterialRemote,
  fetchPublicMaterialPdf,
  isAllowedMaterialRemoteUrl,
  parsePublicMaterialPdfPath,
  readResponseBytesCapped,
  safeMaterialContentType,
} from "./material-download";

// Lote 4 (26/12/2026): allowlist estreita, redirect manual revalidado,
// teto em fluxo e tipo seguro/attachment no download de material.
describe("allowlist de origem de material", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("aceita Drive/Docs e o host exato do Supabase configurado", () => {
    vi.stubEnv("SUPABASE_URL", "https://meuprojeto.supabase.co");
    expect(isAllowedMaterialRemoteUrl("https://drive.google.com/file/d/abc/view")).toBe(true);
    expect(isAllowedMaterialRemoteUrl("https://docs.google.com/document/d/abc")).toBe(true);
    expect(isAllowedMaterialRemoteUrl("https://drive.usercontent.google.com/download?id=abc")).toBe(true);
    expect(isAllowedMaterialRemoteUrl("https://meuprojeto.supabase.co/storage/v1/object/sign/course-media/a.pdf?token=x")).toBe(true);
  });

  it("recusa outro projeto Supabase, googleusercontent arbitrário e GCS genérico", () => {
    vi.stubEnv("SUPABASE_URL", "https://meuprojeto.supabase.co");
    expect(isAllowedMaterialRemoteUrl("https://outroprojeto.supabase.co/storage/v1/object/public/x/a.pdf")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("https://lh3.googleusercontent.com/abc")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("https://storage.googleapis.com/bucket/a.pdf")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("https://evil.example.com/a.pdf")).toBe(false);
  });

  it("sem SUPABASE_URL configurada, Supabase falha fechado", () => {
    vi.stubEnv("SUPABASE_URL", "");
    expect(isAllowedMaterialRemoteUrl("https://meuprojeto.supabase.co/a.pdf")).toBe(false);
  });

  it("recusa http, IP, localhost, credencial e porta fora do padrão", () => {
    expect(isAllowedMaterialRemoteUrl("http://drive.google.com/file/d/abc")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("https://127.0.0.1/a.pdf")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("https://localhost/a.pdf")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("https://user:pass@drive.google.com/a.pdf")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("https://drive.google.com:8443/a.pdf")).toBe(false);
    expect(isAllowedMaterialRemoteUrl("não é url")).toBe(false);
  });
});

describe("PDF público local da vitrine", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("aceita só caminho simples /materiais/<arquivo>.pdf", () => {
    expect(parsePublicMaterialPdfPath("/materiais/guia-de-sobrevivencia-em-ingles-a1.pdf")).toBe(
      "guia-de-sobrevivencia-em-ingles-a1.pdf",
    );
    for (const raw of [
      "/materiais/../segredo.pdf",
      "/materiais/subpasta/guia.pdf",
      "/materiais/guia.pdf?download=1",
      "//evil.example.com/guia.pdf",
      "https://andersonpalafoz.vercel.app/materiais/guia.pdf",
      "/outra-pasta/guia.pdf",
      "/materiais/guia.html",
    ]) {
      expect(parsePublicMaterialPdfPath(raw), raw).toBeNull();
    }
  });

  it("busca só na origem canônica fixa e não segue redirect", async () => {
    const fetchMock = vi.fn(async () =>
      new Response("PDF", { status: 200, headers: { "content-type": "application/pdf" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await fetchPublicMaterialPdf("/materiais/guia.pdf");
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://andersonpalafoz.vercel.app/materiais/guia.pdf",
      expect.objectContaining({ redirect: "manual" }),
    );

    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest/meta-data" } }),
    ));
    await expect(fetchPublicMaterialPdf("/materiais/guia.pdf")).rejects.toThrow(/redirecionou/);
  });
});

describe("redirect manual revalidado", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("segue redirect dentro da allowlist", async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.includes("drive.google.com")) {
        return new Response(null, {
          status: 302,
          headers: { location: "https://drive.usercontent.google.com/download?id=abc" },
        });
      }
      return new Response("PDF", { status: 200, headers: { "content-type": "application/pdf" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    const response = await fetchMaterialRemote("https://drive.google.com/uc?export=download&id=abc");
    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });

  it("recusa redirect para host fora da allowlist sem buscá-lo", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(null, { status: 302, headers: { location: "https://169.254.169.254/latest/meta-data" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      fetchMaterialRemote("https://drive.google.com/uc?export=download&id=abc"),
    ).rejects.toThrow(/não é autorizada/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("recusa cadeia longa demais de redirects", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(null, { status: 302, headers: { location: "https://drive.google.com/uc?export=download&id=abc" } }),
    ));
    await expect(
      fetchMaterialRemote("https://drive.google.com/uc?export=download&id=abc"),
    ).rejects.toThrow(/redirecionou demais/);
  });
});

describe("teto de leitura em fluxo", () => {
  it("corta ao passar do limite sem consumir o fluxo inteiro", async () => {
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        try {
          controller.enqueue(new Uint8Array(512));
          if (pulls > 50) controller.close();
        } catch { /* fluxo cancelado pelo teto */ }
      },
    });
    await expect(readResponseBytesCapped(new Response(stream), 1024)).rejects.toThrow(/excede o limite/);
    expect(pulls).toBeLessThan(10);
  });

  it("fetchMaterialBytes recusa HTML e arquivo acima do teto", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response("<html>login</html>", { headers: { "content-type": "text/html" } }),
    ));
    await expect(fetchMaterialBytes("https://drive.google.com/file/d/abc/view", 1024)).rejects.toThrow(/não retornou o arquivo/);

    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(new Uint8Array(2048), { headers: { "content-type": "application/pdf" } }),
    ));
    await expect(fetchMaterialBytes("https://drive.google.com/file/d/abc/view", 1024)).rejects.toThrow(/excede o limite/);
    vi.unstubAllGlobals();
  });
});

describe("tipo seguro para exibição inline", () => {
  it("PDF/imagem/áudio/vídeo conhecidos exibem inline", () => {
    expect(safeMaterialContentType("application/pdf")).toEqual({ contentType: "application/pdf", disposition: "inline", extension: "pdf" });
    expect(safeMaterialContentType("image/png; charset=binary").disposition).toBe("inline");
    expect(safeMaterialContentType("audio/mpeg").extension).toBe("mp3");
  });

  it("SVG/HTML/Office/desconhecido sai como attachment octet-stream", () => {
    for (const type of ["image/svg+xml", "text/html", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/zip", "", null, undefined]) {
      expect(safeMaterialContentType(type), String(type)).toEqual({
        contentType: "application/octet-stream",
        disposition: "attachment",
        extension: null,
      });
    }
  });
});
