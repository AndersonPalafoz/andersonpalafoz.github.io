import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  allowLimitedRequest: vi.fn(),
  findUser: vi.fn(),
  insert: vi.fn(),
  values: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock("@/lib/contact-rate-limit", () => ({
  allowLimitedRequest: mocks.allowLimitedRequest,
  getRequestIp: (headers: Headers) => headers.get("x-real-ip") || "unknown",
}));
vi.mock("@/lib/db", () => ({
  db: { query: { users: { findFirst: mocks.findUser } }, insert: mocks.insert },
}));
vi.mock("@/lib/email", () => ({ sendEmailNotification: mocks.sendEmail }));

import { POST } from "./route";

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
    mocks.sendEmail.mockResolvedValue(undefined);
  });

  it("permite envio legítimo e normaliza o e-mail antes de limitar", async () => {
    mocks.findUser.mockResolvedValue({ id: 1, email: "aluno@example.com", name: "Aluno", loginMethod: "external-password", mustChangePassword: false, approvalStatus: "approved" });
    const response = await POST(request(" Aluno@Example.com "));

    expect(response.status).toBe(200);
    expect(mocks.allowLimitedRequest).toHaveBeenNthCalledWith(1, "password-recovery-ip", "203.0.113.42", 20);
    expect(mocks.allowLimitedRequest).toHaveBeenNthCalledWith(2, "password-recovery-email", "aluno@example.com", 3);
    expect(mocks.values).toHaveBeenCalledOnce();
    expect(mocks.sendEmail).toHaveBeenCalledOnce();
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
