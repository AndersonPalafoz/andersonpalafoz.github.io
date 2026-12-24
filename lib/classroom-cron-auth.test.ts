import { afterEach, describe, expect, it, vi } from "vitest";
import { cronUserId, isAuthorizedClassroomCron } from "./classroom-cron-auth";

// Fase 2B expandida: autenticação do cron do Google Classroom sem teste direto.
function requisicao(headers: Record<string, string> = {}) {
  return new Request("https://exemplo.test/api/cron", { headers });
}

describe("autenticação do cron do Classroom", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sem CRON_SECRET configurado, ninguém passa", () => {
    vi.stubEnv("CRON_SECRET", "");
    expect(isAuthorizedClassroomCron(requisicao({ authorization: "Bearer qualquer" }))).toBe(false);
  });

  it("exige Bearer exato (comparação em tempo constante)", () => {
    vi.stubEnv("CRON_SECRET", "segredo-do-cron");
    expect(isAuthorizedClassroomCron(requisicao({ authorization: "Bearer segredo-do-cron" }))).toBe(true);
    expect(isAuthorizedClassroomCron(requisicao({ authorization: "Bearer segredo-do-cro" }))).toBe(false);
    expect(isAuthorizedClassroomCron(requisicao({ authorization: "Bearer segredo-do-cron-x" }))).toBe(false);
    expect(isAuthorizedClassroomCron(requisicao({ authorization: "segredo-do-cron" }))).toBe(false);
    expect(isAuthorizedClassroomCron(requisicao())).toBe(false);
  });

  it("cronUserId só devolve id válido de requisição autorizada", () => {
    vi.stubEnv("CRON_SECRET", "segredo-do-cron");
    const ok = { authorization: "Bearer segredo-do-cron" };
    expect(cronUserId(requisicao({ ...ok, "x-classroom-user-id": "12" }))).toBe(12);
    expect(cronUserId(requisicao({ ...ok, "x-classroom-user-id": "0" }))).toBeNull();
    expect(cronUserId(requisicao({ ...ok, "x-classroom-user-id": "abc" }))).toBeNull();
    expect(cronUserId(requisicao({ "x-classroom-user-id": "12" }))).toBeNull();
  });
});
