import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (relativePath: string) => fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");

describe("Contact page dark mode contrast", () => {
  it("defines dark backgrounds and foregrounds for the page shell and form", () => {
    const page = read("app/contato/page.tsx");
    const form = read("components/contact-form.tsx");

    expect(page).toContain("dark:bg-background");
    expect(page).toContain("dark:text-foreground");
    expect(page).toContain("surface-card"); // cartões de caminho usam a superfície compartilhada, escura no dark
    expect(form).toContain("surface-card"); // fundo do formulário vem da classe compartilhada (.surface-card usa --surface, escuro no dark mode)
    expect(form).toContain("dark:text-foreground");
    expect(form).toContain("dark:placeholder:text-muted-foreground");
  });
});
