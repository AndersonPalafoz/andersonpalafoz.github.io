import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (relativePath: string) => readFileSync(join(root, relativePath), "utf8");

// O botão de boas-vindas vivia no código morto da antiga página; a ação
// continua na API, sem UI viva que a dispare hoje.
describe("external classes welcome email feature", () => {
  const manager = read("components/external-classes-manager.tsx");
  const route = read("app/api/professor/external-classes/route.ts");

  it("does not promise a welcome-email button in the alive UI", () => {
    expect(manager).not.toContain("handleSendWelcomeEmail");
  });

  it("contains the server-side action handler for sending welcome emails", () => {
    expect(route).toContain('action === "sendWelcomeEmail"');
    expect(route).toContain("sendEmailNotification");
    expect(route).toContain("Boas-vindas");
  });
});
