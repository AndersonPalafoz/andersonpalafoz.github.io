import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const coursesPage = readFileSync(new URL("./cursos/page.tsx", import.meta.url), "utf8");
const aboutPage = readFileSync(new URL("./sobre/page.tsx", import.meta.url), "utf8");
const levelsUtility = readFileSync(new URL("../lib/levels.ts", import.meta.url), "utf8");

describe("CEFR communication contract", () => {
  it("communicates that public courses run from A1 to B2, materials to C1-C2", () => {
    expect(coursesPage).toContain("Do A1 ao B2, um passo de cada vez");
    expect(coursesPage).toContain("biblioteca de materiais pode avançar até C1 e C2");
  });

  it("formats advanced materials with the complete C1-C2 range", () => {
    expect(levelsUtility).toContain('return "Avançado [C1-C2]"');
  });

  it("communicates the CEFR distinction on the About page and metadata", () => {
    expect(aboutPage).toContain("aulas de inglês do A1 ao B2");
    expect(aboutPage).toContain("materiais que podem avançar até os níveis C1 e C2");
    expect(aboutPage).toContain("As aulas são organizadas do");
    expect(aboutPage).toContain("A1 ao B2");
    expect(aboutPage).toContain("C1 e C2");
  });
});
