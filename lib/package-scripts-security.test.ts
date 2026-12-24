import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Guarda P0 (23/12/2026): nenhum script do package.json pode embutir
// credencial de banco. URL postgres em script so e aceita sem
// usuario/senha e apontando para localhost (placeholder inerte);
// credencial real vem sempre do ambiente (NEON_DATABASE_URL/DATABASE_URL).
describe("package.json scripts nao embutem credencial de banco", () => {
  const pkg = JSON.parse(
    readFileSync(join(process.cwd(), "package.json"), "utf8"),
  ) as { scripts?: Record<string, string> };
  const scripts = Object.entries(pkg.scripts ?? {});

  it("nenhum script contem host Neon nem URL postgres com credencial", () => {
    for (const [name, command] of scripts) {
      expect(command, name).not.toContain("neon.tech");
      const urls = command.match(/postgres(?:ql)?:\/\/[^\s'"}]+/g) ?? [];
      for (const raw of urls) {
        const url = new URL(raw);
        expect(url.username, name).toBe("");
        expect(url.password, name).toBe("");
        expect(["localhost", "127.0.0.1"], name).toContain(url.hostname);
      }
    }
  });

  it("test:unit le NEON_DATABASE_URL do ambiente", () => {
    expect(pkg.scripts?.["test:unit"] ?? "").toContain(
      "${NEON_DATABASE_URL:-",
    );
  });
});
