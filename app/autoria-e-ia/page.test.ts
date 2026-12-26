import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("página de autoria, fontes e IA", () => {
  it("declara responsabilidade, revisão humana e canal de contestação sem admissão indevida", () => {
    const page = read("app/autoria-e-ia/page.tsx");
    expect(page).toContain("responsabilidade pedagógica e editorial");
    expect(page).toContain("revisão");
    expect(page).toContain("não são usados para treinar modelos de IA");
    expect(page).toContain("10 dias úteis");
    expect(page).toContain("sem que isso signifique reconhecimento de violação");
    expect(page).not.toContain("todo o conteúdo é gerado por IA");
  });

  it("está ligada no rodapé, no sitemap e nos termos", () => {
    expect(read("components/footer.tsx")).toContain('"/autoria-e-ia"');
    expect(read("app/sitemap.ts")).toContain('path: "/autoria-e-ia"');
    expect(read("app/termos/page.tsx")).toContain("/autoria-e-ia");
  });
});
