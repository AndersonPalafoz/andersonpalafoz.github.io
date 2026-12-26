import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const shell = readFileSync(resolve(root, "app/dashboard/dashboard-shell.tsx"), "utf8");
const preview = readFileSync(resolve(root, "components/role-preview.tsx"), "utf8");
const css = readFileSync(resolve(root, "app/globals.css"), "utf8");

describe("sidebar compacta sem cortes (26/12/2026)", () => {
  it("nome quebra linha e e-mail quebra só depois do @, sem .co/m", () => {
    expect(shell).toContain("break-words text-base font-bold leading-snug text-white");
    expect(shell).toContain("[overflow-wrap:anywhere]");
    expect(shell).toContain("<wbr />");
    expect(shell).not.toContain("break-all");
    expect(shell).not.toContain("truncate text-base font-bold text-white");
  });
  it("Ver como em uma linha, explicação recolhível", () => {
    expect(preview).toContain("flex min-w-0 items-center gap-2");
    expect(preview).toContain("min-h-11 min-w-0 flex-1 rounded-lg bg-white");
    expect(preview).toContain("<details");
    expect(preview).toContain("Aluno: somente leitura");
  });
  it("menu sempre com área própria rolável", () => {
    expect(shell).toContain("min-h-0 min-w-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto");
    expect(shell).toContain("overflow-x-clip");
    expect(css).toContain(".dashboard-sidebar nav {\n  overflow-x: hidden;");
  });
  it("cabeçalho, perfil e rodapé compactos", () => {
    expect(shell).toContain("px-3 py-2");
    expect(shell).toContain("grid shrink-0 grid-cols-2 gap-1 border-t border-white/10 p-2");
    expect(shell).toContain("[@media(max-height:640px)]:hidden");
  });
  it("largura responsiva com teto de viewport", () => {
    expect(shell).toContain("w-[19rem] max-w-[92vw]");
  });
});
