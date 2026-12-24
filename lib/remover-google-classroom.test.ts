import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Remoção do Google Classroom (24/12/2026): OAuth, sync, UI, APIs, cron e
// dados importados fora; cursos internos e turmas externas preservados.
const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("Google Classroom removido", () => {
  it("rotas, componentes e libs da integração não existem mais", () => {
    for (const path of [
      "app/api/admin/classroom-sync/route.ts",
      "app/api/admin/classroom-coursework-sync/route.ts",
      "app/api/admin/classroom-submissions-sync/route.ts",
      "app/api/admin/classroom-roster-sync/route.ts",
      "app/api/cron/classroom-sync/route.ts",
      "app/api/integrations/google-classroom/route.ts",
      "components/classroom-import-action.tsx",
      "app/dashboard/classroom-notifications.tsx",
      "lib/google-classroom-api.ts",
      "lib/google-classroom-oauth.ts",
      "lib/google-classroom-crypto.ts",
      "lib/google-classroom-filter.ts",
      "lib/classroom-route-auth.ts",
      "lib/classroom-cron-auth.ts",
    ]) {
      expect(existsSync(new URL(`../${path}`, import.meta.url)), path).toBe(false);
    }
  });

  it("login Google não pede escopo Classroom nem persiste conexão", () => {
    const auth = read("lib/auth.ts");
    expect(auth.toLowerCase()).not.toContain("classroom");
    expect(auth).toContain('scope: "openid email profile"');
  });

  it("cron de sincronização saiu do vercel.json", () => {
    expect(read("vercel.json")).not.toContain("classroom");
  });

  it("schema não declara mais as tabelas importadas", () => {
    const schema = read("drizzle/schema.ts");
    expect(schema).not.toContain("googleClassroom");
    expect(schema).not.toContain("google_classroom_");
    // Cursos internos e turmas externas continuam no schema.
    expect(schema).toContain("externalClasses");
  });

  it("dashboard e relatórios não oferecem importação/sincronização", () => {
    expect(read("app/dashboard/page.tsx").toLowerCase()).not.toContain("classroom");
    expect(read("app/admin/relatorios-academicos/page.tsx").toLowerCase()).not.toContain("classroom");
    expect(read("app/api/admin/academic-reports/route.ts").toLowerCase()).not.toContain("classroom");
  });

  it("migração 0097 apaga só as tabelas importadas", () => {
    const migration = read("drizzle/migrations/0097_remover_google_classroom.sql");
    for (const table of [
      "google_classroom_connections",
      "google_classroom_courses",
      "google_classroom_coursework",
      "google_classroom_submissions",
      "google_classroom_rosters",
    ]) {
      expect(migration).toContain(`DROP TABLE IF EXISTS "${table}"`);
    }
    expect(migration).not.toMatch(/DROP TABLE IF EXISTS "(courses|enrollments|external_classes|users)"/);
  });
});
