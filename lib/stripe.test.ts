import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getStripeOrigin, materialPriceInCents } from "./stripe";

describe("stripe helpers", () => {
  it("ignora a origem da requisição e usa só a configuração do servidor", () => {
    const previousSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const previousNextAuthUrl = process.env.NEXTAUTH_URL;
    const previousVercelUrl = process.env.VERCEL_URL;
    try {
      process.env.NEXT_PUBLIC_SITE_URL = "https://andersonpalafoz.com.br";
      const request = new Request("https://preview.example.com/cursos/1", { headers: { origin: "https://preview.example.com" } });
      expect(getStripeOrigin(request)).toBe("https://andersonpalafoz.com.br");

      // Sem nenhuma origem configurada, a origem da requisição continua
      // sendo ignorada: o fallback é o localhost, não o Origin enviado.
      delete process.env.NEXT_PUBLIC_SITE_URL;
      delete process.env.NEXTAUTH_URL;
      delete process.env.VERCEL_URL;
      expect(getStripeOrigin(request)).toBe("http://localhost:3000");
    } finally {
      if (previousSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = previousSiteUrl;
      if (previousNextAuthUrl === undefined) delete process.env.NEXTAUTH_URL;
      else process.env.NEXTAUTH_URL = previousNextAuthUrl;
      if (previousVercelUrl === undefined) delete process.env.VERCEL_URL;
      else process.env.VERCEL_URL = previousVercelUrl;
    }
  });

  it("usa o fallback configurado quando a origem não está disponível", () => {
    const previous = process.env.NEXTAUTH_URL;
    process.env.NEXTAUTH_URL = "https://andersonpalafoz.com.br";
    expect(getStripeOrigin(new Request("http://localhost:3000"))).toBe("https://andersonpalafoz.com.br");
    if (previous === undefined) delete process.env.NEXTAUTH_URL;
    else process.env.NEXTAUTH_URL = previous;
  });

  it("lê o preço avulso do registro do material, sem valor fixo único", () => {
    expect(materialPriceInCents({ price: "19.90" })).toBe(1990);
    expect(materialPriceInCents({ price: "19.9" })).toBe(1990);
    expect(materialPriceInCents({ price: "0" })).toBe(0);
    expect(materialPriceInCents({ price: null })).toBe(0);
    expect(materialPriceInCents({ price: "abc" })).toBeNaN();
  });

  it("não tem mais preço fixo único para materiais", () => {
    const source = readFileSync(join(process.cwd(), "lib/stripe.ts"), "utf8");
    expect(source).not.toContain("MATERIAL_CHECKOUT_PRICE_CENTS");
    expect(source).not.toContain("4990");
    expect(source).toContain("ensureMaterialPrice");
  });
});
