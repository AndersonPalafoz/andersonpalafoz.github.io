import { describe, expect, it } from "vitest";
import { findPublicEnvViolations, scanPublicEnv } from "../scripts/check-public-env.mjs";

// Item 3 das 14 falhas: nenhum segredo NEXT_PUBLIC / no navegador.
describe("guarda NEXT_PUBLIC", () => {
  it("repositório atual só expõe URL do site e flag de ofertas", () => {
    expect(scanPublicEnv()).toEqual([]);
  });

  it("recusa NEXT_PUBLIC novo fora da allowlist e nome com cara de segredo", () => {
    expect(
      findPublicEnvViolations("lib/x.ts", "const k = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;"),
    ).toHaveLength(1);
    expect(
      findPublicEnvViolations("lib/x.ts", "const k = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;"),
    ).toHaveLength(1);
    expect(
      findPublicEnvViolations("lib/x.ts", "const u = process.env.NEXT_PUBLIC_SITE_URL;"),
    ).toEqual([]);
  });

  it("recusa componente cliente lendo segredo do servidor", () => {
    const client = '"use client";\nconst key = process.env.SUPABASE_SERVICE_ROLE_KEY;';
    expect(findPublicEnvViolations("components/x.tsx", client)).toHaveLength(1);
    const server = 'const key = process.env.SUPABASE_SERVICE_ROLE_KEY;';
    expect(findPublicEnvViolations("lib/x.ts", server)).toEqual([]);
  });
});
