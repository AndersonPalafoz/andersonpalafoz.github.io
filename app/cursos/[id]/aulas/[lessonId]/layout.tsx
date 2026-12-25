import type { Metadata } from "next";
import { getLessonById } from "@/lib/db";
import { parseNumericRouteId } from "@/lib/route-id";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; lessonId: string }>;
}): Promise<Metadata> {
  const { lessonId } = await params;
  // Slug/texto na URL não é ID: não consultar o banco com NaN.
  const numericLessonId = parseNumericRouteId(lessonId);
  if (numericLessonId === null) {
    return { title: "Aula não encontrada | Anderson Palafoz" };
  }
  try {
    const lesson = await getLessonById(numericLessonId);
    if (lesson?.title) {
      return {
        title: `${lesson.title} | Anderson Palafoz`,
        description: lesson.description || "Aula do curso de inglês com Anderson Palafoz.",
      };
    }
  } catch (error) {
    console.error("LessonPage generateMetadata: failed to load lesson", error);
  }
  return { title: "Aula | Anderson Palafoz" };
}

export default function LessonLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
