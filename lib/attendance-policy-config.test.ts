import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("justificada configurável por turma/curso", () => {
  it("migração 0101 cobre curso, turma interna e turma externa com padrão absence", () => {
    const migration = read("drizzle/migrations/0101_justificada_configuravel.sql");
    for (const table of ["courses", "course_offers", "external_classes"]) {
      expect(migration).toContain(`ALTER TABLE "${table}"`);
    }
    expect(migration).toContain("ADD COLUMN IF NOT EXISTS \"excused_attendance_policy\"");
    expect(migration).toContain("DEFAULT 'absence'");
    expect(migration).toContain("IS NULL OR \"excused_attendance_policy\" IN ('absence', 'neutral')");
  });

  it("leitura tolerante não roda DDL e gravar sem migração falha honesto", () => {
    const server = read("lib/attendance-policy-server.ts");
    expect(server).not.toMatch(/ALTER TABLE|CREATE TABLE/i);
    expect(server).toContain("migration-pending");
    expect(server).toContain("EXCUSED_POLICY_MIGRATION_PENDING_MESSAGE");
  });

  it("professor configura nos três formulários e aluno/professor veem a regra", () => {
    expect(read("components/internal-class-create-panel.tsx")).toContain("ExcusedPolicySelect");
    expect(read("components/internal-class-detail.tsx")).toContain("ExcusedPolicySelect");
    expect(read("components/external-class-create-form.tsx")).toContain("ExcusedPolicySelect");
    expect(read("app/admin/cursos/page.tsx")).toContain("ExcusedPolicySelect");
    expect(read("app/dashboard/aluno-externo/page.tsx")).toContain("attendanceRuleLabel(attendanceSummary.excusedPolicy)");
    expect(read("app/professor/boletim/[studentId]/page.tsx")).toContain("excusedPolicyLabel");
    expect(read("app/admin/chamada/page.tsx")).toContain("countAttendanceByPolicy");
  });

  it("APIs validam a política e relatórios passam a política da turma", () => {
    expect(read("app/api/course-offers/route.ts")).toContain("isExcusedAttendancePolicy");
    expect(read("app/api/course-offers/[id]/route.ts")).toContain("setExcusedAttendancePolicy");
    expect(read("app/api/professor/external-classes/route.ts")).toContain("setExcusedAttendancePolicy");
    expect(read("app/api/admin/courses/route.ts")).toContain('z.enum(["absence", "neutral"])');
    expect(read("app/api/aluno/portal/route.ts")).toContain("excusedPolicyLabel");
    expect(read("app/api/professor/external-student-report/route.ts")).toContain("excusedPolicyLabel");
    expect(read("lib/student-record-server.ts")).toContain("getExcusedAttendancePolicies");
  });
});
