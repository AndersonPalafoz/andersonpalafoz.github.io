import type { AttendanceStatus } from "@/lib/avaliacoes-chamada";

/**
 * Compatibilidade de armazenamento da chamada interna.
 *
 * O enum de produção `attendance_status` ainda só aceita
 * present/absent/justified. Até a migração que adiciona `late` ser
 * aprovada e aplicada, "atrasado" é gravado como present=true com um
 * marcador interno no início da anotação. A leitura traduz de volta e
 * remove o marcador, então telas, frequência e exportações veem
 * `late` de verdade sem exigir migração para funcionar hoje.
 */
export const LATE_ATTENDANCE_MARKER = "[[atrasado]]";

export function encodeAttendanceForStorage(
  status: AttendanceStatus,
  notes?: string | null,
): { status: "present" | "absent" | "justified"; present: boolean; notes: string | null } {
  const cleanNotes = notes?.trim().replace(new RegExp(`^\\[\\[atrasado\\]\\]\\s*`), "") || null;
  if (status === "late") {
    return {
      status: "present",
      present: true,
      notes: cleanNotes ? `${LATE_ATTENDANCE_MARKER} ${cleanNotes}` : LATE_ATTENDANCE_MARKER,
    };
  }
  return { status, present: status === "present", notes: cleanNotes };
}

export function decodeAttendanceFromStorage<T extends { status: string; notes?: string | null }>(
  record: T,
): T & { status: AttendanceStatus; notes: string | null } {
  const notes = record.notes ?? null;
  if (record.status === "present" && notes?.startsWith(LATE_ATTENDANCE_MARKER)) {
    return {
      ...record,
      status: "late",
      notes: notes.slice(LATE_ATTENDANCE_MARKER.length).trim() || null,
    };
  }
  return { ...record, status: record.status as AttendanceStatus, notes };
}
