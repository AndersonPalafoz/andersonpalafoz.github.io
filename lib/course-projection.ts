import { isCourseFree } from "@/lib/course-pricing";

/**
 * Projeções mínimas de curso para respostas ao aluno/comprador.
 * Nunca incluir Drive, Stripe, redirect externo, syllabus interno ou
 * campos de gestão: a linha crua de `courses` não sai da API.
 */
export type CourseProjectionInput = {
  id: number;
  title: string;
  level: string;
  description?: string | null;
  category?: string | null;
  instructor?: string | null;
  modality?: string | null;
  isFree?: boolean | null;
  price?: string | number | null;
  imageUrl?: string | null;
  courseType?: number | null;
} | null | undefined;

export function projectCourseForLearner(course: CourseProjectionInput) {
  if (!course) return null;
  return {
    id: course.id,
    title: course.title,
    level: course.level,
    description: course.description ?? null,
    category: course.category ?? null,
    instructor: course.instructor ?? null,
    modality: course.modality ?? null,
    // Normalizado pelo critério único: preço > 0 é pago mesmo com isFree=true.
    isFree: isCourseFree(course),
    price: course.price ?? null,
    imageUrl: course.imageUrl ?? null,
    courseType: course.courseType ?? null,
  };
}

export function projectCourseForReceipt(course: CourseProjectionInput) {
  if (!course) return null;
  return {
    id: course.id,
    title: course.title,
    level: course.level,
    imageUrl: course.imageUrl ?? null,
  };
}
