import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { decodeAttendanceFromStorage, encodeAttendanceForStorage } from "@/lib/attendance-storage";
import { activityVisibleToStudent, sanitizeTaskMetadata } from "@/lib/task-metadata";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("chamada: atrasado sem migração", () => {
  it("grava compatível com o enum atual e lê como late", () => {
    const stored = encodeAttendanceForStorage("late", "Ônibus atrasou");
    expect(stored).toEqual({ status: "present", present: true, notes: "[[atrasado]] Ônibus atrasou" });
    expect(decodeAttendanceFromStorage(stored)).toEqual({ status: "late", present: true, notes: "Ônibus atrasou" });
    expect(decodeAttendanceFromStorage(encodeAttendanceForStorage("present", null)).status).toBe("present");
  });
  it("telas oferecem Atrasado", () => {
    expect(read("components/internal-class-attendance-panel.tsx")).toContain('<option value="late">Atrasado</option>');
    expect(read("app/admin/chamada/page.tsx")).toContain('<option value="late">Atrasados</option>');
  });
});

describe("média separada", () => {
  it("resumo calcula média só de notas e métricas separadas", () => {
    const route = read("app/api/course-offers/[id]/academic-summary/route.ts");
    expect(route).toContain("gradesAverage");
    expect(route).toContain("progressPercent");
    expect(route).toContain("activityCompletionPercent");
    expect(route).not.toContain("progressAverage + activityAverage");
    expect(read("components/internal-class-detail.tsx")).toContain("Média de notas por aluno (0–10), separada de progresso");
  });
});

describe("tarefa individual", () => {
  it("visibilidade só do destinatário", () => {
    expect(activityVisibleToStudent({}, 7)).toBe(true);
    expect(activityVisibleToStudent({ assignedStudentIds: [7] }, 7)).toBe(true);
    expect(activityVisibleToStudent({ assignedStudentIds: [7] }, 8)).toBe(false);
    expect(sanitizeTaskMetadata({ assignedStudentIds: [7, 7, -1, "8"] }).assignedStudentIds).toEqual([7]);
  });
  it("professor atribui, servidor valida turma e cria entrega pendente", () => {
    const route = read("app/api/professor/tarefas/route.ts");
    expect(route).toContain("O aluno destinatário não pertence a esta turma.");
    expect(route).toContain('status: "pending", score: null');
    expect(read("app/professor/tarefas/page.tsx")).toContain('id="task-recipient"');
    expect(read("app/professor/tarefas/page.tsx")).toContain("Turma toda");
  });
  it("rotas do aluno filtram tarefa de outro aluno", () => {
    for (const path of [
      "app/api/activities/[id]/progress/route.ts",
      "app/api/calendar/route.ts",
      "app/api/dashboard/speaking-practice/route.ts",
      "app/api/lessons/[id]/detail/route.ts",
      "app/api/listening/answer/route.ts",
      "app/api/speaking/attempts/route.ts",
      "app/api/writing/attempts/route.ts",
    ]) expect(read(path), path).toContain("activityVisibleToStudent");
  });
});
