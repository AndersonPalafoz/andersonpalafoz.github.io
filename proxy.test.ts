import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getTokenMock = vi.fn();
vi.mock("next-auth/jwt", () => ({ getToken: (...args: unknown[]) => getTokenMock(...args) }));
vi.mock("@/lib/auth-secret", () => ({ getAuthSecret: () => "segredo-de-teste" }));

import { proxy } from "./proxy";

// Fase 2B expandida: o proxy é a primeira barreira de /admin, /professor e
// /dashboard e não tinha teste direto. O papel vem do token (banco), nunca
// do e-mail; aprovação e conta ativa são exigidas nas três áreas.
type Token = { role?: string; approvalStatus?: string; deletedAt?: string | null } | null;

async function acessar(path: string, token: Token) {
  getTokenMock.mockResolvedValue(token);
  const response = await proxy(new NextRequest(`https://exemplo.test${path}`));
  return response.headers.get("location");
}

const aprovado = (role: string): Token => ({ role, approvalStatus: "approved", deletedAt: null });

describe("proxy de proteção de rotas", () => {
  beforeEach(() => getTokenMock.mockReset());

  it("rota pública passa sem token", async () => {
    expect(await acessar("/blog", null)).toBeNull();
    expect(await acessar("/", null)).toBeNull();
  });

  it("sem token, área interna vai para o login", async () => {
    for (const path of ["/admin", "/professor/alunos", "/dashboard/cursos"]) {
      expect(await acessar(path, null), path).toContain("/login");
    }
  });

  it("/admin exige papel admin ou super_admin aprovado e ativo", async () => {
    expect(await acessar("/admin", aprovado("admin"))).toBeNull();
    expect(await acessar("/admin/usuarios", aprovado("super_admin"))).toBeNull();
    // Papel comum nunca entra, mesmo aprovado (e-mail não concede nada aqui).
    expect(await acessar("/admin", aprovado("user"))).toBe("https://exemplo.test/");
    expect(await acessar("/admin", aprovado("professor"))).toBe("https://exemplo.test/");
    expect(await acessar("/admin", { role: "admin", approvalStatus: "pending" })).toBe("https://exemplo.test/");
    expect(await acessar("/admin", { role: "admin", approvalStatus: "approved", deletedAt: "2026-01-01" })).toBe("https://exemplo.test/");
  });

  it("/professor exige professor/admin aprovado; pendente e bloqueado têm destinos próprios", async () => {
    expect(await acessar("/professor", aprovado("professor"))).toBeNull();
    expect(await acessar("/professor", aprovado("admin"))).toBeNull();
    expect(await acessar("/professor", aprovado("user"))).toContain("/acesso-pendente");
    expect(await acessar("/professor", { role: "professor", approvalStatus: "pending" })).toContain("/acesso-pendente");
    expect(await acessar("/professor", { role: "professor", approvalStatus: "rejected" })).toContain("/acesso-negado?reason=blocked");
    expect(await acessar("/professor", { role: "professor", approvalStatus: "approved", deletedAt: "2026-01-01" })).toContain("/acesso-negado?reason=blocked");
  });

  it("/dashboard exige conta aprovada e ativa, qualquer papel", async () => {
    expect(await acessar("/dashboard", aprovado("user"))).toBeNull();
    expect(await acessar("/dashboard/perfil", { role: "user", approvalStatus: "pending" })).toContain("/acesso-pendente");
    expect(await acessar("/dashboard", { role: "user", approvalStatus: "rejected" })).toContain("/acesso-negado?reason=blocked");
    expect(await acessar("/dashboard", { role: "user", approvalStatus: "approved", deletedAt: "2026-01-01" })).toContain("/acesso-negado?reason=blocked");
  });
});
