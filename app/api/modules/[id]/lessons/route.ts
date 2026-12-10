import { NextResponse } from "next/server";
import { getLessonsByModule } from "@/lib/db";

export async function GET(
  _request: unknown,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const moduleId = Number(id);
    if (!Number.isInteger(moduleId) || moduleId <= 0) return NextResponse.json({ error: "Módulo inválido." }, { status: 400 });
    const lessons = await getLessonsByModule(moduleId);
    return NextResponse.json(lessons.map(({ id: lessonId, title, description, order, duration }) => ({ id: lessonId, title, description, order, duration })));
  } catch (error) {
    console.error("Error fetching lessons:", error);
    return NextResponse.json(
      { error: "Failed to fetch lessons" },
      { status: 500 }
    );
  }
}
