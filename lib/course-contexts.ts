/**
 * Contextos de curso do Anderson e regras de gerenciamento de cada um.
 * Complementa lib/course-types.ts (formato do curso 1-5): aqui é o
 * contexto real de trabalho. Um aluno pode estar em vários contextos
 * sem duplicar a ficha. Preços só os já publicados; institucional não
 * tem preço de vitrine e não é vendido pelo site.
 */
export type CourseContextId =
  | "individual-online" | "turma-online" | "presencial-residencia"
  | "pacote-online" | "pacote-presencial" | "experimental"
  | "megaworks" | "simal-educadores" | "simal-estudantes"
  | "profici-isf" | "proemi";

export interface CourseContext {
  id: CourseContextId;
  label: string;
  context: "proprio" | "institucional";
  modality: "online" | "presencial" | "hibrido";
  priceLabel: string | null;
  scheduleLabel: string;
  managementRules: string[];
  enrollmentOpen: boolean;
}

export const COURSE_CONTEXTS: CourseContext[] = [
  { id: "individual-online", label: "Individual online", context: "proprio", modality: "online", priceLabel: "R$ 75/h", scheduleLabel: "1h por aula, dias a combinar (indisponível terças e sábados)", managementRules: ["Remarcação com 24h", "Material digital incluído; impresso +R$ 5/aula"], enrollmentOpen: true },
  { id: "turma-online", label: "Turma online", context: "proprio", modality: "online", priceLabel: "R$ 450/aluno/mês", scheduleLabel: "2 aulas por semana, máximo de 8 alunos", managementRules: ["Mensalidade dia 10, 5 dias de carência", "Turmas só online"], enrollmentOpen: true },
  { id: "presencial-residencia", label: "Presencial na residência do aluno", context: "proprio", modality: "presencial", priceLabel: "R$ 100/h", scheduleLabel: "1h por aula, dias a combinar (indisponível terças e sábados)", managementRules: ["Remarcação com 24h", "Menor de idade com adulto autorizado no local"], enrollmentOpen: true },
  { id: "pacote-online", label: "Pacote online (4 ou 8 aulas)", context: "proprio", modality: "online", priceLabel: "4 aulas R$ 280 · 8 aulas R$ 540", scheduleLabel: "Aulas de 1h dentro da validade do pacote", managementRules: ["Validade: 4 aulas em 90 dias; 8 aulas em 180 dias, sem perda total do saldo", "Saldo de aulas restantes na ficha do aluno"], enrollmentOpen: true },
  { id: "pacote-presencial", label: "Pacote presencial (4 ou 8 aulas)", context: "proprio", modality: "presencial", priceLabel: "4 aulas R$ 370 · 8 aulas R$ 740", scheduleLabel: "Aulas de 1h na residência do aluno, dentro da validade", managementRules: ["Validade: 4 aulas em 90 dias; 8 aulas em 180 dias, sem perda total do saldo", "Saldo de aulas restantes na ficha do aluno"], enrollmentOpen: true },
  { id: "experimental", label: "Aula experimental", context: "proprio", modality: "online", priceLabel: "Gratuita", scheduleLabel: "Online, cerca de 30 minutos", managementRules: ["Sempre online e mais curta que a aula padrão", "Converter para matrícula sem duplicar a ficha"], enrollmentOpen: true },
  { id: "megaworks", label: "MegaWorks (sábados)", context: "institucional", modality: "presencial", priceLabel: null, scheduleLabel: "Sábados, turmas de 08h, 10h, 13h e 15h", managementRules: ["Chamada, notas e materiais por turma", "Sem prova de speaking nas turmas 10h/15h"], enrollmentOpen: false },
  { id: "simal-educadores", label: "SIMAL — educadores", context: "institucional", modality: "presencial", priceLabel: null, scheduleLabel: "Terças, 17h–18h (1h semanal)", managementRules: ["Track A (Top Notch)", "Matrícula e frequência da casa"], enrollmentOpen: false },
  { id: "simal-estudantes", label: "SIMAL — estudantes 7º–9º ano", context: "institucional", modality: "hibrido", priceLabel: null, scheduleLabel: "Terças, híbrido, 2h", managementRules: ["Track B (Top Notch)", "Matrícula dos alunos da casa; aulas a partir de março/2027"], enrollmentOpen: false },
  { id: "profici-isf", label: "PROFICI / Idiomas sem Fronteiras (histórico 2026)", context: "institucional", modality: "online", priceLabel: null, scheduleLabel: "Turmas de 2026 encerradas (A2 e B1)", managementRules: ["Só histórico e ferramentas de 2026: frequência e certificados", "Não apresentar o Anderson como professor atual do PROFICI", "Certificado por frequência ≥ 75%"], enrollmentOpen: false },
  { id: "proemi", label: "PROEMI (preparação)", context: "institucional", modality: "online", priceLabel: null, scheduleLabel: "Monitoria de Inglês — inscrição em preparação", managementRules: ["Nada é enviado sem revisão e aprovação do Anderson"], enrollmentOpen: false },
];

export const COURSE_CONTEXT_IDS = COURSE_CONTEXTS.map((c) => c.id) as CourseContextId[];

export function isCourseContextId(value: unknown): value is CourseContextId {
  return typeof value === "string" && (COURSE_CONTEXT_IDS as string[]).includes(value);
}

export function getCourseContext(id: CourseContextId): CourseContext {
  const found = COURSE_CONTEXTS.find((c) => c.id === id);
  if (!found) throw new Error(`Contexto de curso desconhecido: ${id}`);
  return found;
}

function normalize(value: string | null | undefined): string {
  return (value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export interface CourseContextSignals {
  /** Contexto explícito gravado (course_context_assignments). Vence o nome. */
  explicitContextId?: string | null;
  institution?: string | null;
  offerName?: string | null;
  courseTitle?: string | null;
  category?: string | null;
  modality?: string | null;
}

/**
 * Contexto explícito vence; sem ele, o nome é só fallback de legado
 * (institucional vence o próprio; sem sinal claro, individual pela modalidade).
 * Renomear uma oferta com contexto explícito NÃO muda a regra de cobrança.
 */
export function classifyCourseContext(signals: CourseContextSignals): CourseContext {
  if (isCourseContextId(signals.explicitContextId)) return getCourseContext(signals.explicitContextId);
  const text = normalize([signals.institution, signals.offerName, signals.courseTitle, signals.category].filter(Boolean).join(" "));
  const presencial = /presencial|residencia/.test(normalize(signals.modality));
  if (/megaworks|mega works/.test(text)) return getCourseContext("megaworks");
  if (text.includes("simal")) return getCourseContext(/educador|professor|track a/.test(text) ? "simal-educadores" : "simal-estudantes");
  if (/profici|idiomas sem fronteiras|\bisf\b/.test(text)) return getCourseContext("profici-isf");
  if (text.includes("proemi")) return getCourseContext("proemi");
  if (text.includes("experimental")) return getCourseContext("experimental");
  if (text.includes("pacote")) return getCourseContext(presencial ? "pacote-presencial" : "pacote-online");
  if (text.includes("turma")) return getCourseContext("turma-online");
  return getCourseContext(presencial ? "presencial-residencia" : "individual-online");
}

export function groupByCourseContext<T>(items: T[], signalsOf: (item: T) => CourseContextSignals) {
  const groups = new Map<CourseContextId, { context: CourseContext; items: T[] }>();
  for (const item of items) {
    const context = classifyCourseContext(signalsOf(item));
    const group = groups.get(context.id) ?? { context, items: [] };
    group.items.push(item);
    groups.set(context.id, group);
  }
  return COURSE_CONTEXTS.filter((c) => groups.has(c.id)).map((c) => groups.get(c.id)!);
}

/**
 * Matrícula fechada de verdade: contexto com enrollmentOpen=false
 * (institucional) não aceita autoinscrição, independente do formato 1–5.
 * Retorna o contexto fechado ou null quando a autoinscrição é permitida.
 */
export function closedSelfEnrollmentContext(signals: CourseContextSignals): CourseContext | null {
  const context = classifyCourseContext(signals);
  return context.enrollmentOpen ? null : context;
}

export const CLOSED_ENROLLMENT_MESSAGE =
  "Este curso não aceita autoinscrição. O aluno precisa ser cadastrado por um professor ou administrador.";
