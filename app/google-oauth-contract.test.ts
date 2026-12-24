import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8");

describe("Google OAuth safety contract", () => {
  it("keeps Workspace scopes out of the default login provider", () => {
    const auth = read("lib/auth.ts");
    // O login básico pede só identidade; nenhum escopo de Calendar é
    // solicitado nem guardado (integração removida em 24/12/2026).
    expect(auth).toContain('scope: "openid email profile"');
    expect(auth).not.toContain('scope: "openid email profile https://www.googleapis.com/auth/calendar.readonly"');
  });

  it("has no Google Calendar authorization anywhere (removed 24/12/2026)", () => {
    const calendarPage = read("app/dashboard/calendario/page.tsx");
    const calendarApi = read("app/api/calendar/route.ts");
    const auth = read("lib/auth.ts");
    for (const code of [calendarPage, calendarApi, auth]) {
      expect(code).not.toContain("calendar.readonly");
      expect(code).not.toContain("Google Calendar");
    }
    expect(calendarPage).not.toContain("signIn(");
    expect(calendarApi).toContain("getDatabaseEvents");
  });

  it("explains consent failures without claiming that Workspace data was imported", () => {
    const login = read("app/login/page.tsx");
    // B12 (24/12): texto acionável para o aluno, detalhe interno fora da tela.
    expect(login).toContain("Não foi possível entrar com o Google agora");
    expect(login).not.toContain("Google Cloud Console");
    expect(login).toContain("window.history.replaceState");
  });
});
