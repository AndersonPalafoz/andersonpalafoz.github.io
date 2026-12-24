import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const read = (p: string) => readFileSync(p, "utf8");
describe("calendar/cursos/speaking/biblioteca 24/12", () => {
  it("calendar: botão sem corte, local/link/fim, sessão explicada", () => {
    const page = read("app/dashboard/calendario/page.tsx");
    expect(page).not.toContain("shrink-0 items-center justify-center gap-2 rounded-lg border border-current");
    expect(page).toContain("w-full");
    expect(page).toContain("event.location");
    expect(page).toContain("meetingLink");
    expect(page).toContain("htmlLink");
    expect(page).toContain("payload?.google.message");
    expect(page).toContain("Reconectar Google Calendar");
    expect(page).toContain("America/Bahia");
  });
  it("google: sem filtro de palavra-chave, com link e paginação", () => {
    const api = read("lib/google-calendar-api.ts");
    expect(api).not.toContain("platformKeywords");
    expect(api).toContain("nextPageToken");
    expect(api).toContain("hangoutLink");
    expect(api).toContain('item.status === "cancelled"');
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
