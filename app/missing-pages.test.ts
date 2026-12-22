import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

const studentInternalClasses = readFileSync(
  new URL("../components/student-internal-classes.tsx", import.meta.url),
  "utf8",
);
const studentInternalClassesPage = readFileSync(
  new URL("./dashboard/turmas-internas/page.tsx", import.meta.url),
  "utf8",
);
const constants = readFileSync(new URL("../lib/constants.ts", import.meta.url), "utf8");
const nextConfig = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
const verifyPageUrl = new URL("./verificar/page.tsx", import.meta.url);

describe("missing pages and course access links", () => {
  it("sends Acessar curso to the real course page with the offer context", () => {
    expect(studentInternalClasses).toContain("courseId: number");
    expect(studentInternalClasses).toContain(
      "href={`/cursos/${item.courseId}?offerId=${item.id}`}",
    );
    expect(studentInternalClasses).not.toContain("/dashboard/cursos/${item.id}");
    expect(studentInternalClassesPage).toContain("courseId: course.id");
  });

  it("provides the /verificar entry page before the coded certificate page", () => {
    expect(existsSync(verifyPageUrl)).toBe(true);
    const verifyPage = readFileSync(verifyPageUrl, "utf8");
    expect(verifyPage).toContain('name="code"');
    expect(verifyPage).toContain("redirect(`/verificar/${encodeURIComponent(code)}`)");
  });

  it("keeps shared navigation constants on existing Portuguese routes", () => {
    for (const route of [
      "/sobre",
      "/cursos",
      "/materiais",
      "/contato",
      "/dashboard/cursos",
      "/dashboard/atividades",
      "/dashboard/biblioteca",
      "/dashboard/calendario",
      "/dashboard/certificados",
      "/dashboard/perfil",
    ]) {
      expect(constants).toContain(`href: "${route}"`);
    }
    for (const legacyRoute of [
      "/about",
      "/courses",
      "/materials",
      "/contact",
      "/dashboard/courses",
      "/dashboard/activities",
      "/dashboard/library",
      "/dashboard/calendar",
      "/dashboard/certificates",
      "/dashboard/profile",
    ]) {
      expect(constants).not.toContain(`href: "${legacyRoute}"`);
      expect(nextConfig).toContain(`source: "${legacyRoute}"`);
    }
    expect(nextConfig).toContain('source: "/dashboard/materiais"');
    expect(nextConfig).toContain('destination: "/dashboard/biblioteca"');
  });
});
