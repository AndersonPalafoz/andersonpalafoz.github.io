import type { Metadata } from "next";
import { getLessonById } from "@/lib/db";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; lessonId: string }>;
}): Promise<Metadata> {
  const { lessonId } = await params;
  try {
    const lesson = await getLessonById(Number(lessonId));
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
