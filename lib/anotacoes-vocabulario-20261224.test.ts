import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { appendVocabularyLine, decideNoteSave, isVisibleNote } from "@/lib/notes";
import {
  editVocabulary,
  mergeVocabulary,
  normalizeVocabularyItem,
  normalizeVocabularyList,
  type VocabularyItem,
} from "@/lib/vocabulary";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const notesRoute = read("app/api/notes/route.ts");
const vocabularyRoute = read("app/api/vocabulary/route.ts");
const notesPage = read("app/dashboard/anotacoes/page.tsx");
const lessonPage = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
const flashcards = read("components/vocabulary-flashcards.tsx");

const item = (patch: Partial<VocabularyItem>): VocabularyItem => ({
  word: "book",
  savedAt: "2026-12-24T00:00:00.000Z",
  dueAt: "2026-12-24T00:00:00.000Z",
  reviews: 0,
  ...patch,
});

describe("anotações criar/editar no servidor", () => {
  it("preenchida cria/edita, vazia limpa, aula inexistente e exclusão admin rejeitam", () => {
    expect(decideNoteSave({ note: "  dúvida  ", lessonExists: true, deletedByAdmin: false }))
      .toEqual({ action: "save", text: "dúvida" });
    expect(decideNoteSave({ note: "   ", lessonExists: true, deletedByAdmin: false }))
      .toEqual({ action: "clear" });
    expect(decideNoteSave({ note: "x", lessonExists: false, deletedByAdmin: false }))
      .toMatchObject({ action: "reject", status: 404 });
    expect(decideNoteSave({ note: "x", lessonExists: true, deletedByAdmin: true }))
      .toMatchObject({ action: "reject", status: 403 });
    expect(decideNoteSave({ note: "a".repeat(10001), lessonExists: true, deletedByAdmin: false }))
      .toMatchObject({ action: "reject", status: 400 });
  });

  it("registro vazio legado não aparece; excluída por admin aparece sem texto", () => {
    expect(isVisibleNote({ note: "", deletedByAdminAt: null })).toBe(false);
    expect(isVisibleNote({ note: "oi", deletedByAdminAt: null })).toBe(true);
    expect(isVisibleNote({ note: "oi", deletedByAdminAt: new Date() })).toBe(true);
  });

  it("vocabulário anexado não duplica nem estoura o limite", () => {
    expect(appendVocabularyLine("", "Vocabulário: book")).toBe("Vocabulário: book");
    expect(appendVocabularyLine("nota", "Vocabulário: book")).toBe("nota\nVocabulário: book");
    expect(appendVocabularyLine("nota\nVocabulário: book", "Vocabulário: book")).toBeNull();
    expect(appendVocabularyLine("a".repeat(9995), "Vocabulário: book")).toBeNull();
  });

  it("rota cria (POST), lista aulas para criar e limpar apaga o registro", () => {
    expect(notesRoute).toContain("export const POST = saveNote");
    expect(notesRoute).toContain('params.get("lessons") === "1"');
    expect(notesRoute).toContain('decision.action === "clear"');
    expect(notesRoute).toContain("db.delete(lessonNotes)");
    expect(notesRoute).toContain("hasNote");
  });

  it("página cria anotação, mostra alteração não salva e sincroniza do servidor", () => {
    expect(notesPage).toContain("Nova anotação");
    expect(notesPage).toContain('method: "POST"');
    expect(notesPage).toContain("Alteração ainda não salva");
    expect(notesPage).toContain("data.note.updatedAt");
  });

  it("aula não sobrescreve anotação que não carregou", () => {
    expect(lessonPage).toContain("noteLoadError");
    expect(lessonPage).toContain("Recarregue a anotação antes de salvar");
    expect(lessonPage).toContain("appendVocabularyLine(personalNote, noteLine)");
    expect(lessonPage).toContain("não entrou na anotação da aula");
  });
});

describe("vocabulário no servidor", () => {
  it("normaliza e descarta item inválido", () => {
    expect(normalizeVocabularyItem({ word: " Book ", translationPt: " livro " }))
      .toMatchObject({ word: "book", translationPt: "livro", reviews: 0 });
    expect(normalizeVocabularyItem({ word: "  " })).toBeNull();
    expect(normalizeVocabularyList([{ word: "a" }, { word: "a" }, null, { word: "b" }]))
      .toHaveLength(2);
  });

  it("junta aparelho e servidor sem perder palavra nem revisão", () => {
    const local = [item({ translationPt: "livro", reviews: 1, dueAt: "2026-12-31T00:00:00.000Z" })];
    const server = [
      item({ definition: "a written work", reviews: 0 }),
      item({ word: "pen", translationPt: "caneta" }),
    ];
    const merged = mergeVocabulary(local, server);
    expect(merged).toHaveLength(2);
    expect(merged.find((entry) => entry.word === "book")).toMatchObject({
      translationPt: "livro",
      definition: "a written work",
      reviews: 1,
    });
  });

  it("editar palavra troca tradução/definição e limpa campo vazio", () => {
    const edited = editVocabulary([item({ translationPt: "livro" })], "book", {
      translationPt: "caderno",
      definition: "",
    });
    expect(edited[0].translationPt).toBe("caderno");
    expect(edited[0].definition).toBeUndefined();
  });

  it("rota sincroniza com remoção explícita e reserva sem tabela", () => {
    expect(vocabularyRoute).toContain("removedWords");
    expect(vocabularyRoute).toContain("vocabulary_table_missing");
    expect(vocabularyRoute).toContain("mergeVocabulary");
    expect(flashcards).toContain("syncVocabularyWithServer");
    expect(flashcards).toContain("Salvar palavra");
    expect(read("drizzle/migrations/0099_vocabulario_servidor.sql")).toContain("user_vocabulary");
  });
});
