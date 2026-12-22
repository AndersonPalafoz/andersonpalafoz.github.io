import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const requestRoleRoute = readFileSync(new URL("./api/user/request-role/route.ts", import.meta.url), "utf8");
const professorStudentsRoute = readFileSync(new URL("./api/professor/students/route.ts", import.meta.url), "utf8");
const registrationPage = readFileSync(new URL("./cadastro/page.tsx", import.meta.url), "utf8");
const professorPage = readFileSync(new URL("./professor/alunos/page.tsx", import.meta.url), "utf8");

describe("role request and teacher moderation contract", () => {
  it("keeps role requests explicit without downgrading approved accounts", () => {
    expect(requestRoleRoute).toContain("requestedRole");
    expect(requestRoleRoute).toContain('currentUser.approvalStatus === "approved" ? "approved" : "pending"');
    expect(requestRoleRoute).toContain('new Set(["student", "professor"])');
  });

  it("limits pending student moderation to admins; teachers keep scoped class students", () => {
    expect(professorStudentsRoute).toContain("requireTeacherOrAdmin");
    expect(professorStudentsRoute).toContain("isAdminRole");
    expect(professorStudentsRoute).toContain("Apenas a administração pode aprovar ou recusar");
    expect(professorStudentsRoute).toContain('requestedRole, "student"');
    expect(professorStudentsRoute).toContain('action === "reject"');
    expect(professorPage).toContain("pendingRestricted");
  });

  it("exposes the request workflow in the UI", () => {
    expect(registrationPage).toContain("Crie sua conta de aluno");
    expect(registrationPage).not.toContain('value="professor"');
    expect(professorPage).toContain("Aprovar aluno");
    expect(professorPage).toContain("Recusar");
  });
});
