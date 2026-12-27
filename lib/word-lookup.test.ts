import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearWordLookupCache,
  lookupWord,
  normalizeWord,
  parseConceptNetResponse,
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
    expect(first?.credit).toContain("ConceptNet");
    expect(first?.credit).toContain("OpenDictionary");
    // Datamuse respondeu e dicionário respondeu: nenhuma reserva é chamada.
    const urls = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls.map(
      (call) => String(call[0]),
    );
    expect(urls.some((url) => url.includes("conceptnet"))).toBe(false);
    expect(urls.some((url) => url.includes("opendictionary"))).toBe(false);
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

  it("reserva ConceptNet: Datamuse 401 (chave exigida) e sinônimos/antônimos respondem", async () => {
    const conceptNetSynonyms = {
      edges: [
        {
          start: { "@id": "/c/en/happy", label: "happy", language: "en" },
          end: { "@id": "/c/en/glad", label: "glad", language: "en" },
          rel: { "@id": "/r/Synonym" },
          weight: 2,
        },
        {
          // Relação simétrica: palavra consultada pode estar em end.
          start: { "@id": "/c/en/joyful", label: "joyful", language: "en" },
          end: { "@id": "/c/en/happy", label: "happy", language: "en" },
          rel: { "@id": "/r/Synonym" },
          weight: 1,
        },
        {
          start: { "@id": "/c/en/happy", label: "happy", language: "en" },
          end: { "@id": "/c/en/glad", label: "Glad", language: "en" },
          rel: { "@id": "/r/Synonym" },
          weight: 3,
        },
        {
          start: { "@id": "/c/en/happy", label: "happy", language: "en" },
          end: { "@id": "/c/pt/feliz", label: "feliz", language: "pt" },
          rel: { "@id": "/r/Synonym" },
          weight: 4,
        },
      ],
    };
    const conceptNetAntonyms = {
      edges: [
        {
          start: { "@id": "/c/en/happy", label: "happy", language: "en" },
          end: { "@id": "/c/en/sad", label: "sad", language: "en" },
          rel: { "@id": "/r/Antonym" },
          weight: 2,
        },
      ],
    };
    expect(parseConceptNetResponse(conceptNetSynonyms, "happy")).toEqual([
      "glad",
      "joyful",
    ]);
    expect(parseConceptNetResponse(null, "happy")).toEqual([]);

    const fetchImpl = vi.fn(async (url: string) => {
      if (url.includes("datamuse")) {
        return { ok: false, status: 401, json: async () => ({}) } as Response;
      }
      if (url.includes("conceptnet") && url.includes("Synonym")) {
        return { ok: true, status: 200, json: async () => conceptNetSynonyms } as Response;
      }
      if (url.includes("conceptnet") && url.includes("Antonym")) {
        return { ok: true, status: 200, json: async () => conceptNetAntonyms } as Response;
      }
      if (url.includes("dictionaryapi")) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              word: "happy",
              meanings: [
                {
                  partOfSpeech: "adjective",
                  definitions: [{ definition: "Feeling pleasure." }],
                  synonyms: [],
                  antonyms: [],
                },
              ],
            },
          ],
        } as Response;
      }
      return { ok: false, status: 404, json: async () => ({}) } as Response;
    }) as unknown as typeof fetch;

    const result = await lookupWord("happy", { fetchImpl });
    expect(result?.meanings).toHaveLength(1);
    expect(result?.synonyms).toEqual(["glad", "joyful"]);
    expect(result?.antonyms).toEqual(["sad"]);
    expect(result?.credit).toContain("ConceptNet (CC BY-SA 4.0)");
  });

  it("reserva OpenDictionary v2: mesmo formato, com sinônimos/antônimos do significado", async () => {
    const openDictionaryPayload = [
      {
        word: "happy",
        phonetic: "/ˈhæpi/",
        phonetics: [{ text: "/ˈhæpi/", audio: "" }],
        meanings: [
          {
            partOfSpeech: "adjective",
            definitions: [
              {
                definition: "Feeling or showing pleasure.",
                example: "I am happy today.",
              },
            ],
            synonyms: ["glad", "joyful"],
            antonyms: ["sad"],
          },
        ],
      },
    ];
    const fetchImpl = fakeFetch({
      dictionaryapi: null,
      opendictionary: openDictionaryPayload,
      rel_syn: [],
      rel_ant: [],
    });
    const result = await lookupWord("happy", { fetchImpl });
    expect(result?.phonetic).toBe("/ˈhæpi/");
    expect(result?.meanings[0].definitions[0].example).toContain("happy");
    expect(result?.synonyms).toEqual(["glad", "joyful"]);
    expect(result?.antonyms).toEqual(["sad"]);
    expect(result?.credit).toContain("OpenDictionary");
    const urls = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls.map(
      (call) => String(call[0]),
    );
    expect(
      urls.some((url) =>
        url.includes("api.opendictionary.dev/api/v2/entries/en/happy"),
      ),
    ).toBe(true);
  });

  it("retorna null quando nenhuma fonte traz nada", async () => {
    const fetchImpl = fakeFetch({ dictionaryapi: null, rel_syn: [], rel_ant: [] });
    expect(await lookupWord("zzzzqq", { fetchImpl })).toBeNull();
    expect(await lookupWord("duas palavras", { fetchImpl })).toBeNull();
  });
});
