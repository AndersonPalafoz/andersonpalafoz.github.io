import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearWordLookupCache,
  lookupWord,
  normalizeWord,
  parseDatamuseResponse,
  parseDictionaryResponse,
  parseWiktionaryResponse,
} from "./word-lookup";

const dictionaryPayload = [
  {
    word: "yesterday",
    phonetic: "/ˈjestədeɪ/",
    phonetics: [
      { text: "/ˈjestədeɪ/", audio: "//api.dictionaryapi.dev/media/yesterday.mp3" },
    ],
    meanings: [
      {
        partOfSpeech: "adverb",
        definitions: [
          {
            definition: "On the day before today.",
            example: "I went to school yesterday.",
          },
        ],
        synonyms: [],
        antonyms: ["tomorrow"],
      },
    ],
  },
];

function fakeFetch(map: Record<string, unknown>) {
  return vi.fn(async (url: string) => {
    const key = Object.keys(map).find((k) => url.includes(k));
    if (!key || map[key] === null) {
      return { ok: false, status: 404, json: async () => ({}) } as Response;
    }
    return { ok: true, status: 200, json: async () => map[key] } as Response;
  }) as unknown as typeof fetch;
}

describe("palavra clicável", () => {
  beforeEach(() => clearWordLookupCache());

  it("normaliza palavra clicada e rejeita texto que não é palavra", () => {
    expect(normalizeWord(" Yesterday, ")).toBe("yesterday");
    expect(normalizeWord("don't")).toBe("don't");
    expect(normalizeWord("duas palavras")).toBeNull();
    expect(normalizeWord("123")).toBeNull();
    expect(normalizeWord("")).toBeNull();
    expect(normalizeWord(null)).toBeNull();
  });

  it("extrai definição, IPA, áudio e exemplo do dicionário", () => {
    const parsed = parseDictionaryResponse(dictionaryPayload, "yesterday");
    expect(parsed?.phonetic).toBe("/ˈjestədeɪ/");
    expect(parsed?.audioUrl).toBe(
      "https://api.dictionaryapi.dev/media/yesterday.mp3",
    );
    expect(parsed?.meanings[0].definitions[0].example).toContain("yesterday");
    expect(parseDictionaryResponse({ title: "No Definitions Found" }, "x")).toBeNull();
    expect(parseDictionaryResponse([], "x")).toBeNull();
  });

  it("limpa sinônimos do Datamuse sem duplicar", () => {
    expect(
      parseDatamuseResponse([{ word: "Past" }, { word: "past" }, { word: "" }, {}]),
    ).toEqual(["past"]);
    expect(parseDatamuseResponse(null)).toEqual([]);
  });

  it("junta dicionário e Datamuse e usa cache na segunda consulta", async () => {
    const fetchImpl = fakeFetch({
      dictionaryapi: dictionaryPayload,
      rel_syn: [{ word: "past" }],
      rel_ant: [{ word: "tomorrow" }],
    });
    const first = await lookupWord("yesterday", { fetchImpl });
    expect(first?.meanings).toHaveLength(1);
    expect(first?.synonyms).toEqual(["past"]);
    expect(first?.antonyms).toEqual(["tomorrow"]);
    expect(first?.credit).toContain("CC BY-SA");
    const calls = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls.length;
    const second = await lookupWord("Yesterday", { fetchImpl });
    expect(second).toBe(first);
    expect(
      (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls.length,
    ).toBe(calls);
  });

  it("fallback: sem dicionário, sinônimos ainda respondem", async () => {
    const fetchImpl = fakeFetch({
      dictionaryapi: null,
      rel_syn: [{ word: "glad" }],
      rel_ant: [],
    });
    const result = await lookupWord("happy", { fetchImpl });
    expect(result?.meanings).toEqual([]);
    expect(result?.synonyms).toEqual(["glad"]);
  });

  it("fallback Wiktionary limpa HTML da definição e do exemplo", async () => {
    const payload = {
      en: [
        {
          partOfSpeech: "Adverb",
          definitions: [
            {
              definition:
                'On the <a href="/wiki/day">day</a> before <a href="/wiki/today">today</a>.',
              examples: ["I saw him <b>yesterday</b>."],
            },
          ],
        },
      ],
    };
    const parsed = parseWiktionaryResponse(payload, "yesterday");
    expect(parsed?.meanings[0].partOfSpeech).toBe("adverb");
    expect(parsed?.meanings[0].definitions[0].definition).toBe(
      "On the day before today.",
    );
    expect(parsed?.meanings[0].definitions[0].example).toBe("I saw him yesterday.");

    const fetchImpl = fakeFetch({
      dictionaryapi: null,
      wiktionary: payload,
      rel_syn: [],
      rel_ant: [{ word: "tomorrow" }],
    });
    const result = await lookupWord("yesterday", { fetchImpl });
    expect(result?.meanings).toHaveLength(1);
    expect(result?.antonyms).toEqual(["tomorrow"]);
  });

  it("retorna null quando nenhuma fonte traz nada", async () => {
    const fetchImpl = fakeFetch({ dictionaryapi: null, rel_syn: [], rel_ant: [] });
    expect(await lookupWord("zzzzqq", { fetchImpl })).toBeNull();
    expect(await lookupWord("duas palavras", { fetchImpl })).toBeNull();
  });
});
