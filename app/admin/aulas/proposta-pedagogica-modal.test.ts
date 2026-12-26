import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(join(process.cwd(), "app/admin/aulas/page.tsx"), "utf8");

describe("admin/aulas — proposta pedagógica em modal", () => {
  it("botão anuncia diálogo e abre o editor", () => {
    expect(page).toContain("Proposta pedagógica");
    expect(page).toContain('aria-haspopup="dialog"');
    expect(page).toContain("onClick={() => openPedagogyEditor(lesson)}");
  });

  it("editor é modal sobre a lista, não formulário no fim da página", () => {
    expect(page).toContain('className="fixed inset-0 z-50 flex items-end justify-center bg-black/50');
    expect(page).toContain('role="dialog"');
    expect(page).toContain('aria-modal="true"');
    expect(page).toContain('aria-labelledby="pedagogy-editor-title"');
    expect(page).toContain("max-h-[92dvh]");
    expect(page).toContain("overflow-y-auto");
  });

  it("fecha com Esc e clique fora, sem fechar durante o salvamento", () => {
    expect(page).toContain('event.key === "Escape" && !savingPedagogy');
    expect(page).toContain("event.target === event.currentTarget && !savingPedagogy");
  });

  it("foco vai para objetivos e rolagem da página trava com o modal aberto", () => {
    expect(page).toContain('<textarea id="pedagogia-objetivos" autoFocus');
    expect(page).toContain('document.body.style.overflow = "hidden"');
  });
});
