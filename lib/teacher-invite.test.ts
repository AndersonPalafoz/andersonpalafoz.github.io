import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: { execute: vi.fn(async () => undefined) } }));

import {
  TEACHER_INVITE_TOKEN_PATTERN,
  TEACHER_INVITE_TTL_MS,
  buildTeacherInviteUrl,
  generateTeacherInviteToken,
  hashTeacherInviteToken,
} from "./teacher-invite";

describe("convite de professor (token)", () => {
  it("token tem 256 bits e o hash não revela o token", () => {
    const token = generateTeacherInviteToken();
    expect(token).toMatch(TEACHER_INVITE_TOKEN_PATTERN);
    const hash = hashTeacherInviteToken(token);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toBe(token);
    expect(hashTeacherInviteToken(token)).toBe(hash);
    expect(generateTeacherInviteToken()).not.toBe(token);
  });

  it("link leva o token no fragmento, fora de servidor/log", () => {
    const token = generateTeacherInviteToken();
    const url = buildTeacherInviteUrl(token);
    expect(url).toContain(`/convite-professor#token=${token}`);
    expect(url).not.toContain(`?token=${token}`);
  });

  it("validade é de 7 dias", () => {
    expect(TEACHER_INVITE_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
