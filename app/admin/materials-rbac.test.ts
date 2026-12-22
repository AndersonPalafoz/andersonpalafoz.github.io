import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const adminAuthPath = path.join(process.cwd(), "lib/admin-auth.ts");
const materialsRoutePath = path.join(process.cwd(), "app/api/admin/materials/route.ts");
const materialsIdRoutePath = path.join(process.cwd(), "app/api/admin/materials/[id]/route.ts");
const materialsBatchRoutePath = path.join(process.cwd(), "app/api/admin/materials/batch/route.ts");
const materialsManagerPath = path.join(process.cwd(), "components/materials-manager.tsx");
const professorMaterialsPagePath = path.join(process.cwd(), "app/professor/materiais/page.tsx");

describe("Phase 4 Governance: material RBAC by authorship", () => {
  it("enforces canManageMaterial checking instructorId and super admin global access", () => {
    const authSource = fs.readFileSync(adminAuthPath, "utf8");
    const routeSource = fs.readFileSync(materialsRoutePath, "utf8");

    expect(authSource).toContain("canManageMaterial");
    expect(authSource).toContain("material.instructorId");
    expect(routeSource).toContain("canManageMaterial");
    expect(routeSource).toContain("Forbidden");
  });

  it("lets professors manage only their own materials; price and permanent delete stay admin", () => {
    const routeSource = fs.readFileSync(materialsRoutePath, "utf8");
    const idRouteSource = fs.readFileSync(materialsIdRoutePath, "utf8");
    const batchRouteSource = fs.readFileSync(materialsBatchRoutePath, "utf8");
    const managerSource = fs.readFileSync(materialsManagerPath, "utf8");
    const professorPageSource = fs.readFileSync(professorMaterialsPagePath, "utf8");

    for (const source of [routeSource, idRouteSource, batchRouteSource]) {
      expect(source).toContain("requireTeacherOrAdmin");
      expect(source).toContain("canManageMaterial");
      expect(source).not.toContain("requireAdmin()");
    }
    expect(routeSource).toContain("Exclusão definitiva de material é apenas da administração");
    expect(batchRouteSource).toContain("permanent_delete");
    expect(professorPageSource).toContain('audience="professor"');
    expect(managerSource).toContain("apenas os materiais de sua autoria");
    expect(managerSource).toContain("{!isProfessor && (<div>");
  });
});
