import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8");

describe("critério: lição presencial com 4 habilidades integradas em ESA", () => {
  const doc = read("docs/licoes-presenciais-esa.md");

  it("documenta listening/speaking/reading/writing em Engage/Study/Activate", () => {
    for (const trecho of [
      "listening, speaking, reading e writing",
      "Engage → Study → Activate",
      "Listening",
      "Speaking",
      "Reading",
      "Writing",
      "gabarito separado",
      "visual útil",
    ]) {
      expect(doc, trecho).toContain(trecho);
    }
  });

  it("fases 0–3 e imagens já atendem listening/speaking/reading/visual", () => {
    for (const file of [
      "components/listening-player.tsx",
      "components/audio-recorder.tsx",
      "components/reading-player.tsx",
      "components/word-lookup.tsx",
      "components/vocabulary-flashcards.tsx",
      "components/grammar-drill.tsx",
      "components/learning-image.tsx",
      "lib/learning-image.ts",
      "docs/midia-registro.md",
    ]) {
      expect(existsSync(resolve(process.cwd(), file)), file).toBe(true);
      expect(doc, file).toContain(file);
    }
  });

  it("writing completo e ESA estrutural continuam gate das fases 4–6", () => {
    for (const trecho of [
      "Writing completo (fase 4)",
      "ESA estrutural (fase 5)",
      "migração",
      "não furar",
      "writing NÃO é dado como pronto",
    ]) {
      expect(doc, trecho).toContain(trecho);
    }
  });
});
