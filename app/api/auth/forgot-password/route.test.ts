import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { passwordResetTokens, users } from "@/drizzle/schema";

const mocks = vi.hoisted(() => ({
  allowLimitedRequest: vi.fn(),
  findUser: vi.fn(),
  insert: vi.fn(),
  values: vi.fn(),
  sendEmail: vi.fn(),
  transaction: vi.fn(),
  update: vi.fn(),
  markEmailVerified: vi.fn(),
}));

vi.mock("@/lib/contact-rate-limit", () => ({
  allowLimitedRequest: mocks.allowLimitedRequest,
  getRequestIp: (headers: Headers) => headers.get("x-real-ip") || "unknown",
}));
vi.mock("@/lib/db", () => ({
  db: { query: { users: { findFirst: mocks.findUser } }, insert: mocks.insert, transaction: mocks.transaction },
}));
vi.mock("@/lib/email", () => ({ sendEmailNotification: mocks.sendEmail }));
vi.mock("@/lib/email-verification", () => ({ markEmailVerified: mocks.markEmailVerified }));

import { POST, PUT } from "./route";

function request(email: string, ip = "203.0.113.42") {
  return new Request("http://localhost/api/auth/forgot-password", {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": ip },
    body: JSON.stringify({ email }),
  });
}

describe("limite da recuperação de senha", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("NEXTAUTH_URL", "https://example.com");
    mocks.allowLimitedRequest.mockResolvedValue(true);
    mocks.insert.mockReturnValue({ values: mocks.values });
    mocks.values.mockResolvedValue(undefined);
    mocks.update.mockReturnValue({ set: () => ({ where: async () => undefined }) });
    mocks.transaction.mockImplementation(async (callback) =>
      callback({ update: mocks.update, insert: mocks.insert }),
    );
    mocks.sendEmail.mockResolvedValue(undefined);
  });

  it("permite envio legítimo e normaliza o e-mail antes de limitar", async () => {
    mocks.findUser.mockResolvedValue({ id: 1, email: "aluno@example.com", name: "Aluno", loginMethod: "credentials", passwordHash: "hash", mustChangePassword: false, approvalStatus: "pending" });
    const response = await POST(request(" Aluno@Example.com "));

    expect(response.status).toBe(200);
    expect(mocks.allowLimitedRequest).toHaveBeenNthCalledWith(1, "password-recovery-ip", "203.0.113.42", 20);
    expect(mocks.allowLimitedRequest).toHaveBeenNthCalledWith(2, "password-recovery-email", "aluno@example.com", 3);
    // Pedido novo invalida os links anteriores antes de emitir o novo.
    expect(mocks.update).toHaveBeenCalledWith(passwordResetTokens);
    expect(mocks.values).toHaveBeenCalledOnce();
    expect(mocks.sendEmail).toHaveBeenCalledOnce();
  });

  it("não envia recuperação para conta excluída", async () => {
    mocks.findUser.mockResolvedValue({ id: 1, email: "aluno@example.com", loginMethod: "credentials", passwordHash: "hash", mustChangePassword: false, approvalStatus: "approved", deletedAt: new Date() });
    expect((await POST(request("aluno@example.com"))).status).toBe(200);
     expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("bloqueia pelo IP antes de consultar a conta", async () => {
    mocks.allowLimitedRequest.mockResolvedValue(false);
    const response = await POST(request("aluno@example.com"));

    expect(response.status).toBe(200);
    expect(mocks.allowLimitedRequest).toHaveBeenCalledOnce();
    expect(mocks.findUser).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("limita por e-mail mesmo com IPs diferentes e não revela o bloqueio", async () => {
    const counts = new Map<string, number>();
    mocks.allowLimitedRequest.mockImplementation(async (scope: string, identifier: string, maximum: number) => {
      const key = `${scope}:${identifier}`;
      const count = (counts.get(key) || 0) + 1;
      counts.set(key, count);
      return count <= maximum;
    });
    mocks.findUser.mockResolvedValue(undefined);
    const responses = [];
    for (let i = 1; i <= 4; i++) responses.push(await POST(request("aluno@example.com", `203.0.113.${i}`)));

    const bodies = await Promise.all(responses.map((response) => response.json()));
    expect(bodies.every((body) => JSON.stringify(body) === JSON.stringify(bodies[0]))).toBe(true);
    expect(mocks.findUser).toHaveBeenCalledTimes(3);
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });

  it("falha de forma fechada se o limitador estiver indisponível", async () => {
    mocks.allowLimitedRequest.mockRejectedValue(new Error("indisponível"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await POST(request("aluno@example.com"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ accepted: true, message: "Se o e-mail estiver cadastrado, enviaremos instruções de recuperação." });
    expect(mocks.findUser).not.toHaveBeenCalled();
    expect(mocks.sendEmail).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

function resetRequest(token = "a".repeat(64)) {
  return new Request("http://localhost/api/auth/forgot-password", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, password: "SenhaForte123!" }),
  });
}

describe("uso único do token de recuperação", () => {
  let conditions: Array<{ table: unknown; condition: SQL }>;
  let tokenAvailable: boolean;
  let eligible: boolean;

  beforeEach(() => {
    vi.resetAllMocks();
    mocks.allowLimitedRequest.mockResolvedValue(true);
    conditions = [];
    tokenAvailable = true;
    eligible = true;
    mocks.transaction.mockImplementation(async (callback) => callback({ update: mocks.update }));
    mocks.update.mockImplementation((table) => ({
      set: () => ({
        where: (condition: SQL) => {
          conditions.push({ table, condition });
          return { returning: async () => {
            if (table === passwordResetTokens) {
              if (!tokenAvailable) return [];
              tokenAvailable = false;
              return [{ userId: 42 }];
            }
            return eligible ? [{ id: 42 }] : [];
          } };
        },
      }),
    }));
  });

  it("reivindica token não usado e não expirado e atualiza apenas conta elegível na mesma transação", async () => {
    const response = await PUT(resetRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ reset: true });
    expect(mocks.transaction).toHaveBeenCalledOnce();
    expect(conditions.map(({ table }) => table)).toEqual([passwordResetTokens, users, passwordResetTokens]);
    const dialect = new PgDialect();
    const tokenQuery = dialect.sqlToQuery(conditions[0].condition);
    expect(tokenQuery.sql).toContain('"tokenHash"');
    expect(tokenQuery.sql).toContain('"usedAt" is null');
    expect(tokenQuery.sql).toContain('"expiresAt" > now()');
    const userQuery = dialect.sqlToQuery(conditions[1].condition);
    expect(userQuery.sql).toContain('"deletedAt" is null');
    expect(userQuery.params).toEqual(expect.arrayContaining([42, "credentials", "external-password", "admin-created", false]));
    // Reset concluído prova o controle do e-mail.
    expect(mocks.markEmailVerified).toHaveBeenCalledOnce();
  });

  it("rejeita reutilização e não atualiza a senha novamente", async () => {
    expect((await PUT(resetRequest())).status).toBe(200);
    expect((await PUT(resetRequest())).status).toBe(400);
    expect(mocks.update.mock.calls.filter(([table]) => table === users)).toHaveLength(1);
  });

  it("rejeita token ausente, usado ou expirado sem atualizar a conta", async () => {
    tokenAvailable = false;
    expect((await PUT(resetRequest())).status).toBe(400);
    expect(mocks.update).toHaveBeenCalledOnce();
  });

  it("rejeita contas que não atendem às condições atuais", async () => {
    eligible = false;
    expect((await PUT(resetRequest())).status).toBe(403);
  });

  it("rejeita token malformado antes da transação", async () => {
    expect((await PUT(resetRequest("invalid"))).status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("limita tentativas de redefinição quando o limitador nega", async () => {
    mocks.allowLimitedRequest.mockResolvedValue(false);
    expect((await PUT(resetRequest())).status).toBe(429);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("não informa sucesso quando a transação falha", async () => {
    mocks.transaction.mockRejectedValue(new Error("indisponível"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await PUT(resetRequest())).status).toBe(500);
    error.mockRestore();
  });
});
