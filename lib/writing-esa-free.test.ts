import { describe, expect, it } from "vitest";
import {
  countWords,
  parseOptionalWritingScore,
  parseWritingPromptConfig,
  parseWritingRubric,
  validateWritingSubmission,
} from "./writing";
import {
  activityEsaStage,
  esaChecklist,
  evaluateEvidence,
  parseEvidenceConfig,
  PILOT_TEMPLATES,
} from "./esa";
import {
  dailyEnglishQuiz,
  dailySentenceFallback,
  ENGLISH_QUIZ_BANK,
  USEFUL_SENTENCES,
  parseOpenTrivia,
  parseTatoeba,
  parseWikimediaImages,
} from "./free-enrichment";
import { isLanguageToolEnabled, parseLanguageToolMatches } from "./languagetool";

describe("writing", () => {
  it("conta palavras e respeita faixa configurada sem inventar faixa", () => {
    expect(countWords("  Hello   world\nagain ")).toBe(3);
    const config = parseWritingPromptConfig({ writing: { genre: "e-mail", minWords: 5, maxWords: 2 } });
    expect(config).toEqual({ genre: "e-mail", objective: null, minWords: 5, maxWords: null });
    expect(validateWritingSubmission("one two", config).ok).toBe(false);
    expect(validateWritingSubmission("one two three four five", config).ok).toBe(true);
    expect(validateWritingSubmission("", parseWritingPromptConfig(null)).ok).toBe(false);
  });

  it("rubrica molde aceita 1-5 ou null e nunca deriva nota", () => {
    expect(parseWritingRubric({ grammar: 3 })).toEqual({
      taskCoherence: null, vocabulary: null, grammar: 3, spelling: null,
    });
    expect(parseWritingRubric({ grammar: 6 })).toBeNull();
    expect(parseWritingRubric(undefined)).toEqual({
      taskCoherence: null, vocabulary: null, grammar: null, spelling: null,
    });
  });

  it("nota omitida é null, nunca 0 nem padrão", () => {
    expect(parseOptionalWritingScore(undefined)).toBeNull();
    expect(parseOptionalWritingScore("")).toBeNull();
    expect(parseOptionalWritingScore(0)).toBe(0);
    expect(parseOptionalWritingScore(101)).toBeUndefined();
  });
});

describe("esa", () => {
  it("etapa declarada manda; sem declaração infere só para exibição", () => {
    expect(activityEsaStage({ type: "writing" })).toEqual({ stage: "activate", declared: false });
    expect(activityEsaStage({ type: "quiz", esaStage: "engage" })).toEqual({ stage: "engage", declared: true });
    expect(activityEsaStage({ type: "listening", metadata: { esaStage: "study" } }).declared).toBe(true);
  });

  it("checklist aponta lacuna sem travar", () => {
    const checklist = esaChecklist([{ type: "listening" }, { type: "speaking" }]);
    expect(checklist.missing).toEqual(["engage"]);
    expect(checklist.complete).toBe(false);
  });

  it("evidência desligada por padrão não trava conclusão/certificado", () => {
    expect(parseEvidenceConfig(null)).toEqual({ required: false, kinds: [] });
    expect(evaluateEvidence(parseEvidenceConfig(null), {})).toEqual({ canComplete: true, missing: [] });
    const required = parseEvidenceConfig({ required: true, kinds: ["writing", "reflection"] });
    expect(evaluateEvidence(required, { writing: true })).toEqual({ canComplete: false, missing: ["reflection"] });
    // required sem kinds não trava: configuração incompleta não pune aluno.
    expect(parseEvidenceConfig({ required: true, kinds: [] }).required).toBe(false);
  });

  it("pilotos são moldes sem preço nem conteúdo inventado", () => {
    expect(PILOT_TEMPLATES.map((pilot) => pilot.key)).toEqual([
      "tradicional-comecar-do-zero",
      "esp-trabalho-entrevista",
    ]);
    for (const pilot of PILOT_TEMPLATES) {
      expect(pilot.priceNote).toContain("modalidade vigente");
      for (const session of pilot.sessions) {
        expect(session.steps.map((step) => step.esaStage)).toEqual(["engage", "study", "activate"]);
        expect(session.steps.every((step) => step.prompt.includes("[Anderson preenche:"))).toBe(true);
      }
    }
    expect(PILOT_TEMPLATES[1].needsAnalysisFields?.length).toBeGreaterThan(0);
  });
});

describe("enriquecimento gratuito", () => {
  it("quiz Open Trivia decodifica, posiciona correta e credita licença", () => {
    const quiz = parseOpenTrivia({
      results: [{
        category: "General Knowledge",
        question: "What is &quot;hello&quot; in Portuguese?",
        correct_answer: "Olá",
        incorrect_answers: ["Adeus", "Obrigado", "Por favor"],
      }],
    });
    expect(quiz?.options[quiz.correctIndex]).toBe("Olá");
    expect(quiz?.license).toContain("CC BY-SA");
    expect(quiz?.sourceUrl).toBe("https://opentdb.com");
    expect(quiz?.licenseUrl).toBe("https://creativecommons.org/licenses/by-sa/4.0/");
    expect(parseOpenTrivia({ results: [] })).toBeNull();
  });

  it("quiz de inglês útil e frase do dia têm explicação, pronúncia e exemplo", () => {
    expect(ENGLISH_QUIZ_BANK.length).toBeGreaterThanOrEqual(14);
    for (const q of ENGLISH_QUIZ_BANK) {
      expect(q.explanation?.length).toBeGreaterThan(10);
      expect(q.options[q.correctIndex]).toBeTruthy();
    }
    expect(dailyEnglishQuiz(new Date("2026-12-26T12:00:00Z")).category).toMatch(/Vocabulário|Gramática|Cultura útil/);
    for (const sentence of USEFUL_SENTENCES) {
      expect(sentence.pronunciation).toBeTruthy();
      expect(sentence.exampleEn).toBeTruthy();
      expect(sentence.focus).toBeTruthy();
    }
  });

  it("frase Tatoeba só entra com tradução pareada; fallback sempre existe", () => {
    expect(parseTatoeba({ results: [{ text: "Hello.", translations: [] }] })).toBeNull();
    const sentence = parseTatoeba({
      results: [{ text: "Hello.", translations: [[{ text: "Olá." }]] }],
    });
    expect(sentence).toMatchObject({ english: "Hello.", portuguese: "Olá.", source: "Tatoeba" });
    expect(dailySentenceFallback(new Date("2026-12-23T12:00:00Z")).english.length).toBeGreaterThan(0);
  });

  it("imagem Wikimedia sem licença registrada é descartada", () => {
    const images = parseWikimediaImages({
      query: { pages: {
        "1": { title: "File:London.jpg", imageinfo: [{ url: "https://x/l.jpg", descriptionurl: "https://x/London", extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, Artist: { value: "<a>Ana</a>" } } }] },
        "2": { title: "File:SemLicenca.jpg", imageinfo: [{ url: "https://x/s.jpg", descriptionurl: "https://x/S", extmetadata: {} }] },
      } },
    });
    expect(images).toHaveLength(1);
    expect(images[0]).toMatchObject({ license: "CC BY-SA 4.0", author: "Ana" });
  });
});

describe("languagetool preparado e desligado", () => {
  it("desligado por padrão; só liga com env explícita", () => {
    expect(isLanguageToolEnabled({})).toBe(false);
    expect(isLanguageToolEnabled({ LANGUAGETOOL_OPT_IN_ENABLED: "true" })).toBe(true);
  });

  it("limita a 3 apontamentos e não produz nota", () => {
    const hints = parseLanguageToolMatches(
      { matches: Array.from({ length: 6 }, (_, i) => ({ message: `m${i}`, offset: 0, length: 2, replacements: [{ value: "ok" }] })) },
      "I is happy",
    );
    expect(hints).toHaveLength(3);
    expect(hints[0]).toEqual({ message: "m0", excerpt: "I ", suggestion: "ok" });
  });
});
