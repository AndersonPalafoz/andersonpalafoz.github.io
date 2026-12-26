import { describe, expect, it } from "vitest";
import { readLimitedFormData, readLimitedJsonObject, readLimitedText, stringField } from "./api-body";

function jsonRequest(body: string, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/teste", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

describe("readLimitedJsonObject", () => {
  it("aceita objeto JSON dentro do limite", async () => {
    const result = await readLimitedJsonObject(jsonRequest('{"nome":"Ana"}'), 1024);
    expect(result).toEqual({ ok: true, value: { nome: "Ana" } });
  });

  it("recusa pelo Content-Length declarado antes de ler o corpo", async () => {
    const result = await readLimitedJsonObject(
      jsonRequest('{"nome":"Ana"}', { "content-length": "999999" }),
      1024,
    );
    expect(result).toMatchObject({ ok: false, status: 413 });
  });

  it("recusa corpo real acima do limite mesmo sem Content-Length confiável", async () => {
    const big = JSON.stringify({ mensagem: "a".repeat(2048) });
    const result = await readLimitedJsonObject(
      jsonRequest(big, { "content-length": "10" }),
      1024,
    );
    expect(result).toMatchObject({ ok: false, status: 413 });
  });

  it("mede bytes, não caracteres (multibyte conta pelo tamanho real)", async () => {
    // 600 × "é" = 1200 bytes em UTF-8, acima de 1024.
    const body = JSON.stringify({ mensagem: "é".repeat(600) });
    const result = await readLimitedJsonObject(jsonRequest(body), 1024);
    expect(result).toMatchObject({ ok: false, status: 413 });
  });

  it("recusa JSON inválido, array, null e primitivo com 400", async () => {
    for (const body of ["{quebrado", "[1,2,3]", "null", '"texto"', "42", ""]) {
      const result = await readLimitedJsonObject(jsonRequest(body), 1024);
      expect(result, body).toMatchObject({ ok: false, status: 400 });
    }
  });

  it("usa as mensagens customizadas da rota", async () => {
    const result = await readLimitedJsonObject(jsonRequest("{quebrado"), 1024, {
      invalid: "Formato de mensagem inválido.",
      tooLarge: "A mensagem excede o tamanho permitido.",
    });
    expect(result).toEqual({ ok: false, status: 400, error: "Formato de mensagem inválido." });
  });
});

describe("stringField", () => {
  it("devolve a string e trata qualquer outro tipo como vazio", () => {
    const body = { nome: "Ana", idade: 30, extra: { x: 1 }, lista: ["a"], nulo: null };
    expect(stringField(body, "nome")).toBe("Ana");
    expect(stringField(body, "idade")).toBe("");
    expect(stringField(body, "extra")).toBe("");
    expect(stringField(body, "lista")).toBe("");
    expect(stringField(body, "nulo")).toBe("");
    expect(stringField(body, "ausente")).toBe("");
  });
});

describe("readLimitedJsonObject em fluxo (M7)", () => {
  it("corta a leitura ao passar do teto sem consumir o fluxo inteiro", async () => {
    let pulls = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        try {
          controller.enqueue(new TextEncoder().encode("a".repeat(512)));
          if (pulls > 50) controller.close();
        } catch { /* fluxo cancelado pelo corte: pull tardio é esperado */ }
      },
    });
    const request = new Request("http://localhost/api/teste", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: stream,
      // @ts-expect-error duplex é exigido pelo fetch do Node para corpo em fluxo
      duplex: "half",
    });
    const result = await readLimitedJsonObject(request, 1024);
    expect(result).toMatchObject({ ok: false, status: 413 });
    expect(pulls).toBeLessThan(10);
  });
});

describe("readLimitedText/readLimitedFormData (Lote 4)", () => {
  it("texto acima do teto é recusado em fluxo, dentro passa", async () => {
    const ok = await readLimitedText(jsonRequest("relatório"), 1024);
    expect(ok).toEqual({ ok: true, text: "relatório" });
    const big = await readLimitedText(jsonRequest("a".repeat(2048)), 1024);
    expect(big).toMatchObject({ ok: false, status: 413 });
  });

  it("multipart dentro do teto parseia; acima é recusado antes do parse", async () => {
    const form = new FormData();
    form.set("file", new File(["conteudo"], "foto.png", { type: "image/png" }));
    form.set("context", "material");
    const request = new Request("http://localhost/api/upload", { method: "POST", body: form });
    const parsed = await readLimitedFormData(request, 1024 * 1024);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.formData.get("context")).toBe("material");
      expect(parsed.formData.get("file")).toBeInstanceOf(File);
    }

    const bigForm = new FormData();
    bigForm.set("file", new File([new Uint8Array(4096)], "foto.png", { type: "image/png" }));
    const bigRequest = new Request("http://localhost/api/upload", { method: "POST", body: bigForm });
    const refused = await readLimitedFormData(bigRequest, 1024);
    expect(refused).toMatchObject({ ok: false, status: 413 });
  });
});
