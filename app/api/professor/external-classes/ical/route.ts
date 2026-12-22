import { NextResponse } from "next/server";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { isAdminRole } from "@/lib/role-capabilities";
import { db } from "@/lib/db";
import { externalClasses, externalClassTeacherAssignments } from "@/drizzle/schema";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireTeacherOrAdmin();
    const teacherId = session?.user?.id;
    if (!teacherId) {
      return NextResponse.json({ error: "Acesso restrito a professores e administradores aprovados." }, { status: 403 });
    }

    const classColumns = {
      id: externalClasses.id,
      institution: externalClasses.institution,
      className: externalClasses.className,
      classDays: externalClasses.classDays,
      classTime: externalClasses.classTime,
      startDate: externalClasses.startDate,
      endDate: externalClasses.endDate,
      modality: externalClasses.modality,
      meetingLink: externalClasses.meetingLink,
      classroomLocation: externalClasses.classroomLocation,
    };

    let classes;
    if (isAdminRole(session.user.role)) {
      // Administrador vê todas as turmas não excluídas.
      classes = await db
        .select(classColumns)
        .from(externalClasses)
        .where(isNull(externalClasses.deletedAt))
        .orderBy(desc(externalClasses.createdAt));
    } else {
      // Professor só vê as próprias turmas e aquelas em que foi atribuído.
      const assignments = await db
        .select({ externalClassId: externalClassTeacherAssignments.externalClassId })
        .from(externalClassTeacherAssignments)
        .where(eq(externalClassTeacherAssignments.teacherId, teacherId));
      const assignedClassIds = assignments.map((assignment) => assignment.externalClassId);

      classes = await db
        .select(classColumns)
        .from(externalClasses)
        .where(
          and(
            isNull(externalClasses.deletedAt),
            assignedClassIds.length > 0
              ? or(eq(externalClasses.teacherId, teacherId), inArray(externalClasses.id, assignedClassIds))
              : eq(externalClasses.teacherId, teacherId),
          ),
        )
        .orderBy(desc(externalClasses.createdAt));
    }

    let icsContent = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//Anderson Palafoz Platform//External Classes//PT\nCALSCALE:GREGORIAN\nMETHOD:PUBLISH\n";

    for (const item of classes) {
      const location = item.classroomLocation || item.meetingLink || "Online";
      icsContent += "BEGIN:VEVENT\n";
      icsContent += `UID:external-class-${item.id}@andersonpalafoz.vercel.app\n`;
      icsContent += `SUMMARY:${item.className} - ${item.institution}\n`;
      icsContent += `DESCRIPTION:Modalidade: ${item.modality} \\n Dias: ${item.classDays} \
 Horario: ${item.classTime} \
 Local: ${location}\n`;
      icsContent += `LOCATION:${location}\n`;
      icsContent += `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z\n`;
      icsContent += `DTSTART:${new Date(item.startDate || Date.now()).toISOString().replace(/[-:]/g, "").split(".")[0]}Z\n`;
      icsContent += `DTEND:${new Date(item.endDate || Date.now()).toISOString().replace(/[-:]/g, "").split(".")[0]}Z\n`;
      icsContent += "END:VEVENT\n";
    }

    icsContent += "END:VCALENDAR";

    return new NextResponse(icsContent, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": "attachment; filename=\"turmas-externas-anderson-palafoz.ics\"",
      },
    });
  } catch (error) {
    console.error("Error generating iCal:", error);
    return NextResponse.json({ error: "Erro ao gerar arquivo iCal." }, { status: 500 });
  }
}
