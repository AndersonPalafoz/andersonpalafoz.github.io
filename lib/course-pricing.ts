/**
 * Critério ÚNICO de gratuidade de curso (correção 24/12/2026).
 *
 * Antes cada camada decidia de um jeito: acesso `isFree || price <= 0`,
 * matrícula `isFree && price <= 0`, UI/checkout só `isFree`. Um curso com
 * `isFree=true` e preço cadastrado vazava conteúdo de graça e, ao mesmo
 * tempo, não podia ser comprado nem matriculado.
 *
 * Regra segura escolhida: o PREÇO manda. Pago se `price > 0`, independente
 * da marca `isFree`; gratuito somente se `price <= 0` (ou ausente). A marca
 * `isFree` continua existindo como cadastro/rótulo administrativo, mas não
 * abre nem fecha paywall sozinha. Nenhum preço é alterado por esta função.
 *
 * Módulo puro (sem banco) para poder ser usado em Server e Client Components.
 */
export type CoursePricingInput = {
  isFree?: boolean | null;
  price?: string | number | null;
};

export function coursePriceValue(course: CoursePricingInput): number {
  if (course.price === null || course.price === undefined || course.price === "") return 0;
  const value = Number(course.price);
  // Preço ilegível não vira gratuidade: fail-closed como pago.
  return Number.isFinite(value) ? value : Number.POSITIVE_INFINITY;
}

export function isCourseFree(course: CoursePricingInput): boolean {
  return coursePriceValue(course) <= 0;
}

/** Curso externo/corporativo (tipo 4): nunca é público, mesmo gratuito. */
export function isExternalCourse(course: { courseType?: number | null }): boolean {
  return Number(course.courseType) === 4;
}
