import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const shell = readFileSync(resolve(root, "app/dashboard/dashboard-shell.tsx"), "utf8");
const preview = readFileSync(resolve(root, "components/role-preview.tsx"), "utf8");
const css = readFileSync(resolve(root, "app/globals.css"), "utf8");

describe("sidebar sem cortes (26/12/2026)", () => {
  it("nome quebra linha e e-mail quebra sem truncar", () => {
    expect(shell).toContain("break-words text-base font-bold leading-snug text-white");
    expect(shell).toContain("break-all text-base leading-snug text-white/80");
    expect(shell).not.toContain("truncate text-base font-bold text-white");
  });
  it("Ver como empilha rótulo e seletor em largura total", () => {
    expect(preview).toContain("flex min-w-0 flex-col gap-2");
    expect(preview).toContain("min-h-11 w-full min-w-0 rounded-lg bg-white");
  });
  it("sem rolagem horizontal na sidebar e na navegação", () => {
    expect(shell).toContain("overflow-x-clip");
    expect(shell).toContain("overflow-x-hidden overflow-y-auto");
    expect(css).toContain(".dashboard-sidebar nav {\n  overflow-x: hidden;");
  });
  it("largura responsiva com teto de viewport", () => {
    expect(shell).toContain("w-[19rem] max-w-[92vw]");
  });
});
