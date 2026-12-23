import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("menu com Início visível", () => {
  it("Início é o primeiro link do menu desktop e mobile, logo continua link", () => {
    const navbar = readFileSync("components/navbar.tsx", "utf8");
    expect(navbar).toContain('const navLinks = [\n  { href: "/", label: "Início" },');
    expect(navbar.match(/label: "Início"/g)).toHaveLength(1);
    expect(navbar).toContain('aria-label="Anderson Palafoz — página inicial"');
    expect(navbar).toContain('aria-current={isActive(link.href) ? "page" : undefined}');
    // Ícone de casa nos dois menus (desktop e mobile), logado ou não:
    // o botão Início não pode depender de clicar na logo.
    expect(navbar.match(/link\.href === "\/" && <Home/g)).toHaveLength(2);
    expect(navbar).toContain('if (href === "/") return pathname === "/";');
  });
});
