/**
 * Fase 6 — enriquecimento gratuito, sem cadastro e sem cartão.
 *
 * Quiz cultural (Open Trivia Database, CC BY-SA), frase do dia (Tatoeba,
 * CC BY) e imagens (Wikimedia Commons, licença guardada por imagem).
 * Toda fonte externa tem timeout, cache em memória e fallback honesto:
 * se a API cair ou o limite grátis acabar, o recurso degrada com aviso —
 * nunca cobra, nunca quebra a página. Analytics/anti-spam/e-mail/agenda
 * (Umami/Turnstile/Resend/Cal.com) NÃO são cadastrados aqui: dependem de
 * decisão e cadastro de Anderson (D-A1).
 */

const FETCH_TIMEOUT_MS = 4000;
const cache = new Map<string, { at: number; value: unknown }>();

async function cachedJson<T>(key: string, ttlMs: number, url: string): Promise<T | null> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { accept: "application/json" },
    });
    if (!response.ok) return null;
    const value = (await response.json()) as T;
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch {
    return null;
  }
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&eacute;/g, "é")
    .replace(/&rsquo;/g, "’")
    .replace(/&ldquo;|&rdquo;/g, '"');
}

/* ---------------- Quiz cultural (Open Trivia, CC BY-SA) ---------------- */

export type CulturalQuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  category: string;
  source: string;
  license: string;
  sourceUrl?: string;
  licenseUrl?: string;
  explanation?: string;
};

/** Fallback próprio e revisado, usado quando a API gratuita não responde. */
export const FALLBACK_QUIZ: CulturalQuizQuestion = {
  question: "Which city is the capital of England?",
  options: ["London", "Dublin", "Cardiff", "Edinburgh"],
  correctIndex: 0,
  category: "Culture",
  source: "Anderson Palafoz (fallback revisado)",
  license: "Uso no site",
};

export function parseOpenTrivia(payload: unknown): CulturalQuizQuestion | null {
  const results = (payload as { results?: unknown[] })?.results;
  const first = Array.isArray(results) ? (results[0] as Record<string, unknown>) : null;
  if (!first || typeof first.question !== "string" || typeof first.correct_answer !== "string") {
    return null;
  }
  const incorrect = Array.isArray(first.incorrect_answers)
    ? first.incorrect_answers.filter((item): item is string => typeof item === "string")
    : [];
  if (incorrect.length < 1) return null;
  // Ordem determinística pela pergunta: estável entre aluno e conferência.
  const options = [first.correct_answer, ...incorrect].map(decodeHtmlEntities);
  const seed = [...String(first.question)].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const correctIndex = seed % options.length;
  const [correct] = options.splice(0, 1);
  options.splice(correctIndex, 0, correct);
  return {
    question: decodeHtmlEntities(first.question),
    options,
    correctIndex,
    category: typeof first.category === "string" ? decodeHtmlEntities(first.category) : "Culture",
    source: "Open Trivia Database",
    license: "CC BY-SA 4.0",
    sourceUrl: "https://opentdb.com",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  };
}

/** Quiz próprio de inglês útil: vocabulário, gramática e cultura que o
 * aluno usa de verdade, com explicação em português. Roda por dia. */
export const ENGLISH_QUIZ_BANK: CulturalQuizQuestion[] = [
  { question: "Choose the correct sentence:", options: ["She don't like coffee.", "She doesn't like coffee.", "She doesn't likes coffee.", "She not like coffee."], correctIndex: 1, category: "Gramática", source: "Anderson Palafoz", license: "Uso no site", explanation: "Com he/she/it, a negação é doesn't + verbo na forma base: She doesn't like coffee." },
  { question: "What does “borrow” mean in “Can I borrow your pen?”", options: ["Emprestar para alguém", "Pegar emprestado", "Comprar", "Perder"], correctIndex: 1, category: "Vocabulário", source: "Anderson Palafoz", license: "Uso no site", explanation: "Borrow = pegar emprestado. Lend = emprestar para alguém: Can you lend me your pen?" },
  { question: "Complete: “I have lived in Salvador ___ 2020.”", options: ["for", "since", "from", "at"], correctIndex: 1, category: "Gramática", source: "Anderson Palafoz", license: "Uso no site", explanation: "Since + ponto no tempo (since 2020). For + duração (for six years)." },
  { question: "In a job interview, “Tell me about yourself” asks you to…", options: ["List every job since childhood", "Summarize your experience and strengths", "Ask about the salary first", "Talk about your family"], correctIndex: 1, category: "Cultura útil", source: "Anderson Palafoz", license: "Uso no site", explanation: "Responda em 1–2 minutos: quem você é, sua experiência e por que combina com a vaga." },
  { question: "Choose the correct sentence:", options: ["I'm agree with you.", "I agree with you.", "I am agree you.", "I agreeing with you."], correctIndex: 1, category: "Gramática", source: "Anderson Palafoz", license: "Uso no site", explanation: "Agree já é verbo: I agree (sem am). Para discordar: I disagree." },
  { question: "What does “actually” mean?", options: ["Atualmente", "Na verdade", "Ativamente", "Eventualmente"], correctIndex: 1, category: "Vocabulário", source: "Anderson Palafoz", license: "Uso no site", explanation: "Actually = na verdade (falso amigo!). Atualmente = currently / nowadays." },
  { question: "Complete: “If it rains tomorrow, we ___ at home.”", options: ["stay", "stays", "will stay", "stayed"], correctIndex: 2, category: "Gramática", source: "Anderson Palafoz", license: "Uso no site", explanation: "First conditional: If + presente, will + verbo. If it rains, we will stay." },
  { question: "At a restaurant, “Could we have the bill, please?” means…", options: ["Queremos o cardápio", "A conta, por favor", "Mais água, por favor", "A reserva, por favor"], correctIndex: 1, category: "Cultura útil", source: "Anderson Palafoz", license: "Uso no site", explanation: "Bill (UK) / check (US) = conta. Could we have…? é o jeito educado de pedir." },
  { question: "Choose the correct sentence:", options: ["I did a mistake.", "I made a mistake.", "I do a mistake.", "I make a mistake yesterday."], correctIndex: 1, category: "Vocabulário", source: "Anderson Palafoz", license: "Uso no site", explanation: "Collocation fixa: make a mistake (não do). Também: make a decision, do homework." },
  { question: "Complete: “She is taller ___ her brother.”", options: ["then", "than", "that", "to"], correctIndex: 1, category: "Gramática", source: "Anderson Palafoz", license: "Uso no site", explanation: "Comparativo usa than: taller than. Then = depois/então." },
  { question: "What does “deadline” mean at work?", options: ["Linha telefônica", "Prazo final", "Reunião", "Folga"], correctIndex: 1, category: "Vocabulário", source: "Anderson Palafoz", license: "Uso no site", explanation: "Deadline = prazo final de entrega. The deadline is Friday = o prazo é sexta." },
  { question: "Choose the polite request:", options: ["Give me your email.", "I want your email now.", "Could you share your email, please?", "Email me. Quick."], correctIndex: 2, category: "Cultura útil", source: "Anderson Palafoz", license: "Uso no site", explanation: "Could you… please? soa profissional. Imperativo seco (Give me…) soa rude em inglês." },
  { question: "Complete: “I ___ to the gym three times a week.”", options: ["goes", "go", "going", "gone"], correctIndex: 1, category: "Gramática", source: "Anderson Palafoz", license: "Uso no site", explanation: "Rotina no presente simples: I go. Só he/she/it ganha -s: She goes." },
  { question: "What does “improve” mean?", options: ["Improvisar", "Melhorar", "Importar", "Imprimir"], correctIndex: 1, category: "Vocabulário", source: "Anderson Palafoz", license: "Uso no site", explanation: "Improve = melhorar. I want to improve my English = quero melhorar meu inglês." },
];

export function dailyEnglishQuiz(date = new Date()): CulturalQuizQuestion {
  const day = Math.floor(date.getTime() / 86_400_000);
  return ENGLISH_QUIZ_BANK[day % ENGLISH_QUIZ_BANK.length];
}

export async function getCulturalQuiz(): Promise<CulturalQuizQuestion> {
  // Quiz exibido é o banco próprio de inglês útil (vocabulário, gramática
  // e cultura prática), com explicação. Open Trivia CC BY-SA segue
  // aprovado e registrado, mas pergunta aleatória de fast-food não ensina.
  return dailyEnglishQuiz();
}

/* ---------------- Frase do dia (Tatoeba, CC BY) ---------------- */

export type DailySentence = {
  english: string;
  portuguese: string | null;
  source: string;
  license: string;
  author?: string;
  sourceUrl?: string;
  licenseUrl?: string;
  pronunciation?: string;
  exampleEn?: string;
  examplePt?: string;
  focus?: string;
};

/** Frases úteis do dia: uso real, pronúncia, exemplo e foco — curadoria
 * própria revisada, uma por dia, sem frase aleatória fraca. */
export const USEFUL_SENTENCES: DailySentence[] = [
  { english: "Could you say that again, please?", portuguese: "Você pode repetir, por favor?", pronunciation: "/kʊd juː seɪ ðæt əˈɡen pliːz/ · cud iú sei dét aguén plíz", exampleEn: "Sorry, could you say that again, please? The audio cut out.", examplePt: "Desculpa, pode repetir? O áudio cortou.", focus: "Pedir repetição com educação", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "I'm looking forward to it.", portuguese: "Estou ansioso(a) por isso / mal posso esperar.", pronunciation: "/aɪm ˈlʊkɪŋ ˈfɔːrwərd tu ɪt/ · áim lúquin fór-uard tu ít", exampleEn: "The course starts Monday. I'm looking forward to it!", examplePt: "O curso começa segunda. Mal posso esperar!", focus: "Expectativa positiva (trabalho e vida social)", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "It depends on the situation.", portuguese: "Depende da situação.", pronunciation: "/ɪt dɪˈpendz ɒn ðə ˌsɪtʃuˈeɪʃn/ · it dipênds on dâ sitchuêichan", exampleEn: "Can we meet today? It depends on the situation at work.", examplePt: "Podemos nos reunir hoje? Depende da situação no trabalho.", focus: "Depends on (nunca depends of)", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "Let me check and get back to you.", portuguese: "Deixa eu verificar e te retorno.", pronunciation: "/let miː tʃek ənd ɡet bæk tu juː/ · lét mi tchék and guét bék tu iú", exampleEn: "Good question. Let me check and get back to you today.", examplePt: "Boa pergunta. Deixa eu verificar e te retorno hoje.", focus: "Frase profissional para ganhar tempo", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "I didn't catch that.", portuguese: "Não entendi / não peguei o que você disse.", pronunciation: "/aɪ ˈdɪdnt kætʃ ðæt/ · ái dídent kétch dét", exampleEn: "Sorry, I didn't catch that. Was it fifteen or fifty?", examplePt: "Desculpa, não peguei. Era quinze ou cinquenta?", focus: "Catch = entender o que foi dito", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "That makes sense.", portuguese: "Isso faz sentido.", pronunciation: "/ðæt meɪks sens/ · dét mêiks sêns", exampleEn: "Ah, that makes sense now. Thank you!", examplePt: "Ah, agora faz sentido. Obrigado!", focus: "Reagir a uma explicação", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "I'm running late.", portuguese: "Estou atrasado(a) / vou me atrasar.", pronunciation: "/aɪm ˈrʌnɪŋ leɪt/ · áim rânin lêit", exampleEn: "Sorry, I'm running late. I'll be there in ten minutes.", examplePt: "Desculpa, estou atrasado. Chego em dez minutos.", focus: "Avisar atraso sem drama", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "How do you spell that?", portuguese: "Como se soletra isso?", pronunciation: "/haʊ duː juː spel ðæt/ · ráu du iú spél dét", exampleEn: "My name is Palafoz. — How do you spell that?", examplePt: "Meu nome é Palafoz. — Como se soletra?", focus: "Nome, e-mail e endereço por telefone", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "I agree with you.", portuguese: "Concordo com você.", pronunciation: "/aɪ əˈɡriː wɪð juː/ · ái agrí uíd iú", exampleEn: "I agree with you. Practice every day really works.", examplePt: "Concordo com você. Praticar todo dia funciona mesmo.", focus: "Agree é verbo: sem am", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "Could you speak more slowly, please?", portuguese: "Você pode falar mais devagar, por favor?", pronunciation: "/kʊd juː spiːk mɔːr ˈsloʊli pliːz/ · cud iú spíik mór slôuli plíz", exampleEn: "I'm learning English. Could you speak more slowly, please?", examplePt: "Estou aprendendo inglês. Pode falar mais devagar?", focus: "Pedir ajuda sem travar a conversa", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "I'll take care of it.", portuguese: "Eu cuido disso / deixa comigo.", pronunciation: "/aɪl teɪk keər ɒv ɪt/ · áil têik kér ov ít", exampleEn: "Don't worry about the report. I'll take care of it.", examplePt: "Não se preocupe com o relatório. Deixa comigo.", focus: "Assumir uma tarefa no trabalho", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "What do you mean?", portuguese: "O que você quer dizer?", pronunciation: "/wɒt duː juː miːn/ · uót du iú míin", exampleEn: "What do you mean by 'soon'? Today or tomorrow?", examplePt: "O que você quer dizer com 'em breve'? Hoje ou amanhã?", focus: "Pedir esclarecimento", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "It was nice meeting you.", portuguese: "Foi um prazer conhecer você.", pronunciation: "/ɪt wɒz naɪs ˈmiːtɪŋ juː/ · it uós náis míitin iú", exampleEn: "It was nice meeting you. Let's keep in touch!", examplePt: "Foi um prazer conhecer você. Vamos manter contato!", focus: "Despedida profissional educada", source: "Anderson Palafoz", license: "Uso no site" },
  { english: "I'm not sure yet.", portuguese: "Ainda não tenho certeza.", pronunciation: "/aɪm nɒt ʃʊər jet/ · áim nót chúr iét", exampleEn: "Are you coming Saturday? I'm not sure yet.", examplePt: "Você vem sábado? Ainda não tenho certeza.", focus: "Responder sem se comprometer", source: "Anderson Palafoz", license: "Uso no site" },
];

export const FALLBACK_SENTENCES: DailySentence[] = USEFUL_SENTENCES;

export function dailySentenceFallback(date = new Date()): DailySentence {
  const day = Math.floor(date.getTime() / 86_400_000);
  return FALLBACK_SENTENCES[day % FALLBACK_SENTENCES.length];
}

export function parseTatoeba(payload: unknown): DailySentence | null {
  const results = (payload as { results?: unknown[] })?.results;
  if (!Array.isArray(results)) return null;
  for (const item of results) {
    const record = item as { text?: unknown; translations?: unknown };
    if (typeof record.text !== "string" || !record.text.trim() || record.text.length > 140) continue;
    const groups = Array.isArray(record.translations) ? record.translations : [];
    const flat = groups.flatMap((group) => (Array.isArray(group) ? group : []));
    const portuguese = flat.find(
      (entry): entry is { text: string } =>
        Boolean(entry) && typeof (entry as { text?: unknown }).text === "string",
    );
    if (!portuguese) continue;
    return {
      english: record.text.trim(),
      portuguese: portuguese.text.trim(),
      source: "Tatoeba",
      license: "CC BY 2.0 FR",
    };
  }
  return null;
}

export async function getDailySentence(): Promise<DailySentence> {
  // Frase exibida é a curadoria útil do dia, com pronúncia e exemplo.
  return dailySentenceFallback();
}

/* ---------------- Imagens (Wikimedia Commons) ---------------- */

export type LicensedImage = {
  title: string;
  imageUrl: string;
  descriptionUrl: string;
  license: string;
  author: string | null;
};

/** Imagem só entra com licença registrada; sem licença, é descartada. */
export function parseWikimediaImages(payload: unknown): LicensedImage[] {
  const pages = (payload as { query?: { pages?: Record<string, unknown> } })?.query?.pages;
  if (!pages || typeof pages !== "object") return [];
  const images: LicensedImage[] = [];
  for (const page of Object.values(pages)) {
    const record = page as {
      title?: unknown;
      imageinfo?: Array<{
        url?: unknown;
        descriptionurl?: unknown;
        extmetadata?: Record<string, { value?: unknown }>;
      }>;
    };
    const info = record.imageinfo?.[0];
    const license = info?.extmetadata?.LicenseShortName?.value;
    if (
      typeof record.title !== "string" ||
      typeof info?.url !== "string" ||
      typeof info?.descriptionurl !== "string" ||
      typeof license !== "string" ||
      !license.trim()
    ) {
      continue;
    }
    const authorRaw = info.extmetadata?.Artist?.value;
    images.push({
      title: record.title.replace(/^File:/, ""),
      imageUrl: info.url,
      descriptionUrl: info.descriptionurl,
      license: license.trim(),
      author:
        typeof authorRaw === "string"
          ? authorRaw.replace(/<[^>]*>/g, "").trim().slice(0, 120) || null
          : null,
    });
  }
  return images;
}

export async function searchLicensedImages(term: string): Promise<LicensedImage[]> {
  const clean = term.trim().slice(0, 80);
  if (!clean) return [];
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: `filetype:bitmap ${clean}`,
    gsrnamespace: "6",
    gsrlimit: "6",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "640",
  });
  const payload = await cachedJson(
    `wikimedia:${clean.toLowerCase()}`,
    24 * 60 * 60 * 1000,
    `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
  );
  return parseWikimediaImages(payload);
}
