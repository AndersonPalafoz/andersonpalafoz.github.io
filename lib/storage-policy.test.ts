import { describe, expect, it } from "vitest";
import { contentHashName, storageLevel, STORAGE_QUOTAS } from "./storage-policy";

describe("política de armazenamento", () => {
  it("deduplica pelo conteúdo", () => {
    const a = new TextEncoder().encode("mesmo arquivo");
    expect(contentHashName(a, "webp")).toBe(contentHashName(new Uint8Array(a), ".WEBP"));
    expect(contentHashName(a, "webp")).not.toBe(contentHashName(new TextEncoder().encode("outro"), "webp"));
  });
  it("alerta em 50/70/85 por cento", () => {
    expect(storageLevel(49, 100)).toBe("ok");
    expect(storageLevel(50, 100)).toBe("alertar");
    expect(storageLevel(70, 100)).toBe("agir");
    expect(storageLevel(85, 100)).toBe("parar-midia-nova");
  });
  it("quotas cabem nos planos gratuitos", () => {
    expect(STORAGE_QUOTAS.imageBytes).toBeLessThanOrEqual(5 * 1024 * 1024);
    expect(STORAGE_QUOTAS.publicRepoBytes).toBeLessThan(100 * 1024 * 1024);
  });
});
