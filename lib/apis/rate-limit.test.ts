import { beforeEach, describe, expect, it } from "vitest";
import { clearRateLimit, rateLimited } from "./rate-limit";

describe("rateLimited (M8: nunca fail-open)", () => {
  beforeEach(() => clearRateLimit());

  it("limita mesmo sem APIS_IP_HASH_SALT, derivando do segredo do app", () => {
    const env = { NEXTAUTH_SECRET: "segredo-de-teste" };
    expect(rateLimited({ ip: "203.0.113.1", route: "dictionary", limit: 2, env })).toBe(false);
    expect(rateLimited({ ip: "203.0.113.1", route: "dictionary", limit: 2, env })).toBe(false);
    expect(rateLimited({ ip: "203.0.113.1", route: "dictionary", limit: 2, env })).toBe(true);
  });

  it("limita mesmo sem nenhum segredo no ambiente (sal efêmero)", () => {
    const env = {};
    expect(rateLimited({ ip: "203.0.113.2", route: "books", limit: 1, env })).toBe(false);
    expect(rateLimited({ ip: "203.0.113.2", route: "books", limit: 1, env })).toBe(true);
  });

  it("IP ausente cai num bucket compartilhado em vez de passar livre", () => {
    const env = { APIS_IP_HASH_SALT: "sal" };
    expect(rateLimited({ ip: "", route: "images", limit: 1, env })).toBe(false);
    expect(rateLimited({ ip: "", route: "images", limit: 1, env })).toBe(true);
  });

  it("janela expirada libera de novo", () => {
    const env = { APIS_IP_HASH_SALT: "sal" };
    const base = { ip: "203.0.113.3", route: "antispam", limit: 1, windowMs: 60_000, env };
    expect(rateLimited({ ...base, now: 0 })).toBe(false);
    expect(rateLimited({ ...base, now: 1_000 })).toBe(true);
    expect(rateLimited({ ...base, now: 61_000 })).toBe(false);
  });
});
