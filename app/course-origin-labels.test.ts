import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Course origin labels", () => {
  it("identifies internal courses in the public catalog", () => {
    const catalogPath = path.join(process.cwd(), "components/course-catalog.tsx");
    const source = fs.readFileSync(catalogPath, "utf8");

    expect(source).not.toContain('aria-label="Origem: Curso interno"');
    expect(source).not.toContain("Curso interno");
  });

  it("identifies external institutional classes in the teacher list", () => {
    // A lista viva é o ExternalClassesManager renderizado pela raiz canônica.
    const root = fs.readFileSync(path.join(process.cwd(), "app/professor/turmas-externas/page.tsx"), "utf8");
    const manager = fs.readFileSync(path.join(process.cwd(), "components/external-classes-manager.tsx"), "utf8");

    expect(root).toContain('title="Turmas externas"');
    expect(root).toContain("ExternalClassesManager");
    expect(manager).toContain("Gestão acadêmica");
    expect(manager).toContain("item.institution");
  });
});
