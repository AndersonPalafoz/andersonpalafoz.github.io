import { NextResponse } from "next/server";
import { db, updateCourseProgress } from "@/lib/db";
import { courses } from "@/drizzle/schema";
import { requireApprovedUser } from "@/lib/admin-auth";
import { eq } from "drizzle-orm";
import { hasCourseProgressAccess } from "@/lib/course-access";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Verify user is authenticated
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await params;
    const courseId = parseInt(id);
    const body = await request.json();
    const { lessonsCompleted, totalLessons } = body;

    const auth = await requireApprovedUser();
    if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
    const user = auth.user;
    const userId = user.id;

    const course = await db.query.courses.findFirst({ where: eq(courses.id, courseId) });
    if (!course) return NextResponse.json({ error: "Curso ou usuário não encontrado." }, { status: 404 });
    if (!(await hasCourseProgressAccess(user, course))) {
      return NextResponse.json({ error: "Matricule-se no curso para registrar progresso." }, { status: 403 });
    }

    const result = await updateCourseProgress(
      userId,
      courseId,
      lessonsCompleted,
      totalLessons
    );
    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error("Error updating course progress:", error);
    return NextResponse.json(
      { error: "Failed to update course progress" },
      { status: 500 }
    );
  }
}
