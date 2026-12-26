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

async function acessar(path: string, token: Token, preview?: string, method = "GET", extraHeaders: Record<string, string> = {}) {
  getTokenMock.mockResolvedValue(token);
  const request = new NextRequest(`https://exemplo.test${path}`, {
    method,
    headers: {
      // Navegador real manda Origin em mutação same-origin (CSRF, lib/csrf.ts).
      ...(method !== "GET" ? { origin: "https://exemplo.test" } : {}),
      ...(preview ? { cookie: `ap_role_preview=${preview}` } : {}),
      ...extraHeaders,
    },
  });
  const response = await proxy(request);
  return { location: response.headers.get("location"), status: response.status };
}

async function location(path: string, token: Token) {
  return (await acessar(path, token)).location;
}

const aprovado = (role: string): Token => ({ role, approvalStatus: "approved", deletedAt: null });

describe("proxy de proteção de rotas", () => {
  beforeEach(() => getTokenMock.mockReset());

  it("rota pública passa sem token", async () => {
    expect(await location("/blog", null)).toBeNull();
    expect(await location("/", null)).toBeNull();
  });

  it("sem token, área interna vai para o login", async () => {
    for (const path of ["/admin", "/professor/alunos", "/dashboard/cursos"]) {
      expect(await location(path, null), path).toContain("/login");
    }
  });

  it("/admin exige papel admin ou super_admin aprovado e ativo", async () => {
    expect(await location("/admin", aprovado("admin"))).toBeNull();
    expect(await location("/admin/usuarios", aprovado("super_admin"))).toBeNull();
    // Papel comum nunca entra, mesmo aprovado (e-mail não concede nada aqui).
    expect(await location("/admin", aprovado("user"))).toBe("https://exemplo.test/");
    expect(await location("/admin", aprovado("professor"))).toBe("https://exemplo.test/");
    expect(await location("/admin", { role: "admin", approvalStatus: "pending" })).toBe("https://exemplo.test/");
    expect(await location("/admin", { role: "admin", approvalStatus: "approved", deletedAt: "2026-01-01" })).toBe("https://exemplo.test/");
  });

  it("/professor exige professor/admin aprovado; pendente e bloqueado têm destinos próprios", async () => {
    expect(await location("/professor", aprovado("professor"))).toBeNull();
    expect(await location("/professor", aprovado("admin"))).toBeNull();
    expect(await location("/professor", aprovado("user"))).toContain("/acesso-pendente");
    expect(await location("/professor", { role: "professor", approvalStatus: "pending" })).toContain("/acesso-pendente");
    expect(await location("/professor", { role: "professor", approvalStatus: "rejected" })).toContain("/acesso-negado?reason=blocked");
    expect(await location("/professor", { role: "professor", approvalStatus: "approved", deletedAt: "2026-01-01" })).toContain("/acesso-negado?reason=blocked");
  });

  it("/dashboard exige conta aprovada e ativa, qualquer papel", async () => {
    expect(await location("/dashboard", aprovado("user"))).toBeNull();
    expect(await location("/dashboard/perfil", { role: "user", approvalStatus: "pending" })).toContain("/acesso-pendente");
    expect(await location("/dashboard", { role: "user", approvalStatus: "rejected" })).toContain("/acesso-negado?reason=blocked");
    expect(await location("/dashboard", { role: "user", approvalStatus: "approved", deletedAt: "2026-01-01" })).toContain("/acesso-negado?reason=blocked");
  });
  it("ver como aluno: admin/professor e APIs privilegiadas não vazam", async () => {
    const superadmin = aprovado("super_admin");
    // Páginas de admin/professor voltam para a área do aluno.
    expect((await acessar("/admin", superadmin, "student")).location).toBe("https://exemplo.test/dashboard");
    expect((await acessar("/professor/materiais", superadmin, "student")).location).toBe("https://exemplo.test/dashboard");
    expect((await acessar("/dashboard", superadmin, "student")).location).toBeNull();
    // Leitura de API privilegiada também é barrada (não só mutação).
    for (const path of ["/api/admin/materials", "/api/professor/resumo", "/api/materiais-vitrine/entrevistas", "/api/course-offers", "/api/speaking"]) {
      expect((await acessar(path, superadmin, "student")).status, path).toBe(403);
    }
    // Mutação comum segue somente leitura; sair da prévia continua aberto.
    expect((await acessar("/api/speaking/attempts", superadmin, "student")).status).not.toBe(403);
    expect((await acessar("/api/notes", superadmin, "student", "POST")).status).toBe(403);
    expect((await acessar("/api/admin/role-preview", superadmin, "student", "POST")).status).not.toBe(403);
    // CSRF: mutação cross-site é barrada no proxy; same-origin passa.
    expect((await acessar("/api/notes", superadmin, undefined, "POST", { origin: "https://evil.test" })).status).toBe(403);
    expect((await acessar("/api/notes", superadmin, undefined, "POST", { "content-type": "text/plain", "content-length": "10" })).status).toBe(415);
    expect((await acessar("/api/stripe/webhook", null, undefined, "POST", { origin: "https://evil.test" })).status).not.toBe(403);
    // Sem prévia, superadmin continua entrando normalmente.
    expect((await acessar("/admin", superadmin)).location).toBeNull();
    expect((await acessar("/api/admin/materials", superadmin)).status).not.toBe(403);
  });
});
