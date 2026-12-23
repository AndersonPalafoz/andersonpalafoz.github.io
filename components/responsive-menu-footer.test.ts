import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("responsive menu and footer", () => {
  it("keeps the full desktop menu for wide screens and a touch menu below xl", () => {
    const navbar = read("components/navbar.tsx");

    expect(navbar).toContain("hidden shrink-0 items-center gap-0.5");
    expect(navbar).toContain("min-[1440px]:flex");
    expect(navbar).toContain("flex shrink-0 items-center gap-1.5");
    expect(navbar).toContain("min-[1440px]:hidden");
    expect(navbar).toContain("max-h-[calc(100dvh-6rem)] overflow-y-auto");
    expect(navbar).toContain("min-[560px]:grid-cols-2");
    expect(navbar).not.toMatch(/text-(?:xs|sm)\b|text-\[(?:10|11)px\]/);
  });

  it("uses a two-column footer on small screens and large touch targets", () => {
    const footer = read("components/footer.tsx");
    const navbar = read("components/navbar.tsx");

    expect(footer).toContain("grid min-w-0 grid-cols-2 gap-4 sm:gap-8");
    expect(footer).toContain("col-span-2 max-w-sm space-y-5 lg:col-span-1");
    expect(navbar).toContain("Tema e contraste");
    expect(navbar).toContain("Minha área");
    expect(footer).toContain("flex min-h-11 w-full items-center justify-between");
    expect(footer).toContain("env(safe-area-inset-bottom)");
    expect(footer).toContain("Colossenses 3:23");
  });

  it("clips horizontal overflow without hiding responsive content", () => {
    const globals = read("app/globals.css");
    const frame = read("components/site-frame.tsx");

    expect(globals).toContain("overflow-x: clip");
    expect(frame).toContain("min-w-0 scroll-mt-24 overflow-x-clip");
  });
});
