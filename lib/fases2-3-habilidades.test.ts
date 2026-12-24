import { describe, expect, it } from "vitest";
import {
  looksPortuguese,
  parseMyMemoryResponse,
  rankMeaningsByContext,
  type WordMeaning,
} from "./word-lookup";
import {
  dueVocabulary,
  exportVocabulary,
  parseVocabulary,
  reviewVocabulary,
  upsertVocabulary,
  vocabularyNoteLine,
} from "./vocabulary";
import {
  gradeReading,
  parseReadingMetadata,
  READING_EXEMPLAR_METADATA,
  sanitizeReadingForStudent,
  stripReadingAnswersFromMetadata,
} from "./reading";
import { blogLevelMatches, parseBlogLevel, stripBlogLevelMarker } from "./blog-level";
import { parseStructuredFeedback } from "./feedback-structure";
import { GRAMMAR_DRILL_EXEMPLAR } from "./grammar-drill";
import { LEVEL_TEST_QUESTIONS, levelForScore } from "./level-test";

describe("fase 2 — palavra clicável PT e sentido principal", () => {
  it("ignora palavra em português (acentuada ou comum), sem bloquear inglês", () => {
    expect(looksPortuguese("você")).toBe(true);
    expect(looksPortuguese("exercício")).toBe(true);
    expect(looksPortuguese("porque")).toBe(true);
    expect(looksPortuguese("yesterday")).toBe(false);
    expect(looksPortuguese("market")).toBe(false);
    expect(looksPortuguese("a")).toBe(false);
  });

  it("tradução PT curta do MyMemory, com fallback", () => {
    expect(
      parseMyMemoryResponse(
        { responseData: { translatedText: "ontem; no dia anterior" } },
        "yesterday",
      ),
    ).toBe("ontem");
    expect(parseMyMemoryResponse(null, "yesterday")).toBeNull();
    expect(
      parseMyMemoryResponse({ responseData: { translatedText: "yesterday" } }, "yesterday"),
    ).toBeNull();
  });

  it("sentido principal pela frase; sem frase, ordem do dicionário", () => {
    const meanings: WordMeaning[] = [
      {
        partOfSpeech: "noun",
        definitions: [{ definition: "A financial institution for money." }],
        synonyms: [],
        antonyms: [],
      },
      {
        partOfSpeech: "noun",
        definitions: [
          { definition: "Land beside a river.", example: "We sat by the river bank." },
        ],
        synonyms: [],
        antonyms: [],
      },
    ];
    const ranked = rankMeaningsByContext(meanings, "We sat by the river.", "bank");
    expect(ranked[0].definitions[0].definition).toContain("river");
    expect(rankMeaningsByContext(meanings, null, "bank")).toBe(meanings);
  });
});

describe("fase 2 — vocabulário salvo e flashcard", () => {
  const now = new Date("2026-12-23T12:00:00Z");

  it("salva, revisa hoje/amanhã/semana e exporta", () => {
    let items = upsertVocabulary(
      [],
      { word: "Market", translationPt: "mercado", sentence: "Ana goes to the market." },
      now,
    );
    expect(items[0].word).toBe("market");
    expect(dueVocabulary(items, now)).toHaveLength(1);

    items = reviewVocabulary(items, "market", false, now);
    expect(dueVocabulary(items, now)).toHaveLength(0);
    expect(items[0].dueAt).toBe("2026-12-24T12:00:00.000Z");

    items = reviewVocabulary(items, "market", true, now);
    expect(items[0].dueAt).toBe("2027-01-06T12:00:00.000Z");

    expect(exportVocabulary(items)).toContain("market\tmercado");
    expect(vocabularyNoteLine(items[0])).toContain("Vocabulário: market = mercado");
    expect(parseVocabulary(JSON.stringify(items))).toHaveLength(1);
    expect(parseVocabulary("lixo")).toEqual([]);
  });
});

describe("fase 3 — reading sem migração, gabarito só no servidor", () => {
  it("exemplar válido; aluno não recebe answer/explanation", () => {
    const reading = parseReadingMetadata(READING_EXEMPLAR_METADATA);
    expect(reading?.questions).toHaveLength(3);
    const student = sanitizeReadingForStudent(reading!);
    expect(JSON.stringify(student)).not.toContain("explanation");
    expect(JSON.stringify(student)).not.toContain('"answer"');

    const stripped = stripReadingAnswersFromMetadata({
      ...READING_EXEMPLAR_METADATA,
      lessonId: 7,
    }) as { lessonId: number; reading: unknown };
    expect(stripped.lessonId).toBe(7);
    expect(JSON.stringify(stripped)).not.toContain('"answer"');
  });

  it("corrige e só então devolve explicações", () => {
    const reading = parseReadingMetadata(READING_EXEMPLAR_METADATA)!;
    const grade = gradeReading(reading, { q1: 0, q2: 0, q3: 1 });
    expect(grade.score).toBe(2);
    expect(grade.percent).toBe(67);
    expect(grade.results[1].correct).toBe(false);
    expect(grade.results[1].explanation).toContain("fresh fruit");
    expect(parseReadingMetadata({ skill: "listening" })).toBeNull();
    expect(parseReadingMetadata(null)).toBeNull();
  });
});

describe("fase 3 — blog nível, feedback e drill", () => {
  it("nível por marcador/campo, faixa casa nos dois filtros", () => {
    expect(parseBlogLevel("<!-- nivel: A2 -->\nTexto")).toBe("A2");
    expect(parseBlogLevel("Texto", "A1-A2")).toBe("A1-A2");
    expect(parseBlogLevel("Texto sem marcador")).toBeNull();
    expect(blogLevelMatches("A1-A2", "A1")).toBe(true);
    expect(blogLevelMatches("A1-A2", "B1")).toBe(false);
    expect(blogLevelMatches(null, "A1")).toBe(false);
    expect(stripBlogLevelMarker("<!-- nivel: A2 -->\nOi")).toBe("Oi");
  });

  it("feedback separa estrutura e link interno de revisão", () => {
    const fb = parseStructuredFeedback(
      "Boa tentativa!\nEstrutura: Past simple — did\nRevisar: /blog/past-simple-conte-sua-historia",
    );
    expect(fb.text).toBe("Boa tentativa!");
    expect(fb.structure).toContain("Past simple");
    expect(fb.reviewHref).toBe("/blog/past-simple-conte-sua-historia");
    expect(parseStructuredFeedback("Revisar: https://evil.example").reviewHref).toBeNull();
  });

  it("drill exemplar: 5–8 itens, todos com estrutura/explicação/link interno", () => {
    expect(GRAMMAR_DRILL_EXEMPLAR.length).toBeGreaterThanOrEqual(5);
    expect(GRAMMAR_DRILL_EXEMPLAR.length).toBeLessThanOrEqual(8);
    for (const item of GRAMMAR_DRILL_EXEMPLAR) {
      expect(item.structure.length).toBeGreaterThan(3);
      expect(item.explanation.length).toBeGreaterThan(10);
      expect(item.reviewHref.startsWith("/")).toBe(true);
      expect(item.answer).toBeGreaterThanOrEqual(0);
      expect(item.answer).toBeLessThan(item.options.length);
    }
  });
});

describe("fase 3 — teste de nível com leitura e revisão", () => {
  it("14 perguntas, 2 mini-textos, todas com explicação/tema/link", () => {
    expect(LEVEL_TEST_QUESTIONS).toHaveLength(14);
    const passages = new Set(
      LEVEL_TEST_QUESTIONS.map((q) => q.passage).filter(Boolean),
    );
    expect(passages.size).toBe(2);
    for (const q of LEVEL_TEST_QUESTIONS) {
      expect(q.explanation.length).toBeGreaterThan(10);
      expect(q.topic.length).toBeGreaterThan(3);
      expect(q.reviewHref.startsWith("/")).toBe(true);
    }
    expect(levelForScore(14, 14).level).toBe("B2");
    expect(levelForScore(0, 14).level).toBe("A1");
  });
});
