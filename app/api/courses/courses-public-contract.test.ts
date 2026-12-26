import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("public courses and waitlist contracts", () => {
  it("projects only public course fields and filters deleted courses in SQL", () => {
    const route = read("app/api/courses/route.ts");
    const getSection = route.slice(route.indexOf("export async function GET"));

    expect(getSection).toContain("and(isNull(courses.deletedAt), eq(courses.status, \"published\"))");
    expect(getSection).toContain(".filter(isLearnerVisibleCourse)");
    expect(getSection).toContain("{ courses: visible }");
    // Finalidade/modalidade são etiqueta pública; o plano de curso inteiro
    // (syllabus) nunca sai cru — só o resumo público.
    expect(getSection).toContain("purposeLabel");
    expect(getSection).toContain("displayModalityLabel");
    expect(getSection).toContain("planSummary: publicCoursePlanSummary");
    expect(getSection).toContain("({ syllabus, ...course })");
    expect(getSection).toContain("s-maxage=60");
    for (const privateField of ["stripeProductId", "stripePriceId", "googleDriveLinks", "externalRedirectUrl", "deletedAt: courses.deletedAt"]) {
      expect(getSection).not.toContain(privateField);
    }
  });

  it("rate limits the public waitlist and reuses the pooled database client", () => {
    const route = read("app/api/courses/waitlist/route.ts");

    expect(route).toContain('allowLimitedRequest("course-waitlist-ip", ip, 20)');
    expect(route).toContain('allowLimitedRequest("course-waitlist-email", email, 5)');
    expect(route).toContain("await db.execute(sql`");
    expect(route).not.toContain('from "postgres"');
    expect(route).toContain("isNull(courses.deletedAt)");
  });

  it("CSP efetiva com diretivas atuais + Report-Only estrita coletando", () => {
    const config = read("next.config.ts");

    expect(config).toContain('key: "Content-Security-Policy",');
    expect(config).toContain("Content-Security-Policy-Report-Only");
    expect(config).toContain("object-src 'none'");
    expect(config).toContain("frame-ancestors 'self'");
    expect(config).toContain("connect-src 'self'");
    expect(config.match(/report-uri \/api\/csp-report/g)).toHaveLength(2);
  });
});
