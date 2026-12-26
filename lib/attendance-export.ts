import { escapeCsvCell } from "@/lib/csv";

export interface AttendanceExportRow {
  sessionTitle: string;
  scheduledAt: Date | string;
  courseTitle: string | null;
  studentName: string | null;
  studentEmail: string | null;
  status: string;
  notes: string | null;
  source?: "internal" | "external";
  excusedPolicy?: string;
}

export function attendanceStatusLabel(status: string) {
  if (status === "present") return "Presente";
  if (status === "absent") return "Ausente";
  if (status === "late") return "Atrasado";
  if (status === "justified" || status === "excused") return "Justificado";
  return status;
}

export function buildAttendanceCsv(rows: AttendanceExportRow[]) {
  const header = ["Sessão", "Data", "Curso", "Aluno", "E-mail", "Status", "Origem", "Regra da justificada", "Observações"];
  const lines = [header, ...rows.map((row) => [
    row.sessionTitle,
    new Date(row.scheduledAt).toLocaleString("pt-BR"),
    row.courseTitle,
    row.studentName,
    row.studentEmail,
    attendanceStatusLabel(row.status),
    row.source === "external" ? "Turma externa" : "Turma interna",
    row.excusedPolicy === "neutral" ? "Neutra (fora do cálculo)" : "Conta como falta",
    row.notes,
  ])].map((line) => line.map(escapeCsvCell).join(";"));
  return "\uFEFF" + lines.join("\n");
}
