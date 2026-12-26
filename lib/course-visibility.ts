type CourseIdentity = {
  title?: string | null;
  description?: string | null;
  status?: string | null;
  deletedAt?: Date | string | null;
};

export const COURSE_STATUSES = ["draft", "published", "archived"] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];
export function isCourseStatus(value: unknown): value is CourseStatus {
  return typeof value === "string" && (COURSE_STATUSES as readonly string[]).includes(value);
}
export function isPublishedCourse(course: CourseIdentity) {
  return !course.deletedAt && (course.status == null || course.status === "published");
}

const TECHNICAL_COURSE_MARKERS = [
  "teste docx",
  "validação docx",
  "curso de validação",
  "módulo de teste",
];

/**
 * Identifica cursos técnicos criados apenas para validar documentos, modelos
 * ou fluxos internos. Eles permanecem disponíveis ao administrador, mas não
 * fazem parte do catálogo nem da experiência pedagógica de alunos/professores.
 */
export function isTechnicalCourse(course: CourseIdentity) {
  const searchableText = `${course.title ?? ""} ${course.description ?? ""}`.toLocaleLowerCase("pt-BR");
  return TECHNICAL_COURSE_MARKERS.some((marker) => searchableText.includes(marker));
}

export function isLearnerVisibleCourse(course: CourseIdentity) {
  return isPublishedCourse(course) && !isTechnicalCourse(course);
}
