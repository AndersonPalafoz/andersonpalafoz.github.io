import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const catalogPath = path.join(process.cwd(), "components/course-catalog.tsx");
const legendPath = path.join(process.cwd(), "components/course-type-legend.tsx");
const detailPath = path.join(process.cwd(), "app/cursos/[id]/page.tsx");

describe("public course types experience", () => {
  it("keeps internal course types out of the public catalog", () => {
    const source = fs.readFileSync(catalogPath, "utf8");
    expect(source).not.toContain("Filtros rápidos por tipo de curso");
    expect(source).toContain("aria-pressed");
    expect(source).not.toContain("COURSE_TYPE_OPTIONS");
    expect(source).not.toContain("Tipo de curso");
  });

  it("documents the public class formats in an interactive legend", () => {
    const source = fs.readFileSync(legendPath, "utf8");
    expect(source).toContain("Como funcionam os formatos de aula?");
    expect(source).toContain("<details");
    expect(source).toContain("Individual online");
    expect(source).toContain("Turma online");
    expect(source).not.toContain("Tipo {");
  });

  it("uses dedicated CTAs for personalized and in-person courses", () => {
    const source = fs.readFileSync(detailPath, "utf8");
    expect(source).toContain("Solicitar um percurso personalizado");
    expect(source).toContain("Entrar em contato para agendar");
    expect(source).toContain("/contato?curso=");
  });
});
