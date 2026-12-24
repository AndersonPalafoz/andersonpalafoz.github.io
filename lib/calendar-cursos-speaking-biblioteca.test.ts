import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (p: string) => readFileSync(p, "utf8");
describe("calendar/cursos/speaking/biblioteca 24/12", () => {
  it("calendar: só prazos/aulas internos, sem Google Calendar", () => {
    const page = read("app/dashboard/calendario/page.tsx");
    expect(page).toContain("Prazos das suas aulas");
    expect(page).toContain("America/Bahia");
    expect(page).toContain("w-full");
    expect(page).not.toContain("Google Calendar");
    expect(page).not.toContain("calendar.readonly");
    expect(page).not.toContain("signIn(");
  });
  it("api do calendário: só banco interno, sem chamada ao Google", () => {
    const api = read("app/api/calendar/route.ts");
    expect(api).toContain("getDatabaseEvents");
    expect(api).not.toContain("google-calendar-api");
    expect(api).not.toContain("googleapis.com");
  });
  it("menu: Meus cursos é a plataforma, turmas externas têm nome próprio", () => {
    const shell = read("app/dashboard/dashboard-shell.tsx");
    expect(shell).toContain('{ href: "/dashboard/cursos", label: "Meus cursos"');
    expect(shell).toContain('{ href: "/dashboard/meus-cursos", label: "Turmas externas"');
  });
  it("speaking: gravador de treino mesmo sem atividade", () => {
    const page = read("app/dashboard/speaking/page.tsx");
    expect(page).toContain("activities.length === 0 &&");
    expect(page.split("AudioRecorder").length).toBeGreaterThan(2);
  });
  it("biblioteca: concluído só com completed=true e vitrine no vazio", () => {
    const page = read("app/dashboard/biblioteca/page.tsx");
    expect(page).toContain("eq(materialProgress.completed, true)");
    expect(page).toContain('href="/materiais"');
  });
});
