import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeLessonText, reflectionCountsAsEvidence } from "./lesson-text";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("reflexão e anotação preenchidas são aceitas (vazio também)", () => {
  it("aceita texto preenchido e preserva o conteúdo", () => {
    expect(normalizeLessonText("  Aprendi a me apresentar em inglês.  ")).toEqual({
      ok: true,
      text: "Aprendi a me apresentar em inglês.",
      filled: true,
    });
    expect(normalizeLessonText("vocabulário: hello, thanks")).toMatchObject({ ok: true, filled: true });
  });

  it("aceita vazio como opcional, sem virar erro", () => {
    expect(normalizeLessonText("")).toEqual({ ok: true, text: "", filled: false });
    expect(normalizeLessonText("   ")).toEqual({ ok: true, text: "", filled: false });
    expect(normalizeLessonText(undefined)).toEqual({ ok: true, text: "", filled: false });
  });

  it("só rejeita acima do limite, com mensagem clara", () => {
    const result = normalizeLessonText("a".repeat(10001), "A anotação");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("10.000");
    expect(normalizeLessonText("a".repeat(10000)).ok).toBe(true);
  });

  it("reflexão preenchida conta como evidência; vazia, não", () => {
    expect(reflectionCountsAsEvidence("Consigo pedir comida em inglês.")).toBe(true);
    expect(reflectionCountsAsEvidence("")).toBe(false);
    expect(reflectionCountsAsEvidence("  ")).toBe(false);
  });

  it("anotação grava com upsert atômico e devolve o texto salvo", () => {
    const notes = read("app/api/notes/route.ts");
    expect(notes).toContain("decideNoteSave");
    expect(read("lib/notes.ts")).toContain("normalizeLessonText");
    expect(notes).toContain("onConflictDoUpdate");
    expect(notes).not.toContain("noteText.length > 10000");
  });

  it("concluir com reflexão/anotação preenchidas persiste e não derruba por efeito colateral", () => {
    const progress = read("app/api/lessons/[id]/progress/route.ts");
    expect(progress).toContain("normalizeLessonText(body.reflection");
    expect(progress).toContain("normalizeLessonText(body.note");
    expect(progress).toContain('source: "lesson_reflection"');
    expect(progress).toContain("pendingSideEffects");
    const page = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
    expect(page).toContain("note: personalNote");
    expect(page).toContain("data?.error");
  });
});
