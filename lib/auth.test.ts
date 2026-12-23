import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
}));

vi.mock("./db", () => ({
  db: {
    query: {
      users: {
        findFirst: mocks.findFirst,
      },
    },
  },
}));

import { authOptions } from "./auth";

describe("NextAuth role persistence", () => {
  const jwtCallback = authOptions.callbacks?.jwt;
  const sessionCallback = authOptions.callbacks?.session;
  const signInCallback = authOptions.callbacks?.signIn;

  beforeEach(() => {
    mocks.findFirst.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("persists the database role, approval status, deletion state and user id in the JWT", async () => {
    mocks.findFirst.mockResolvedValue({ id: 42, role: "admin", approvalStatus: "approved", deletedAt: null, avatarUrl: "https://cdn.example.com/avatar.webp" });

    const token = await jwtCallback?.({
      token: { email: "palafozanderson@gmail.com" },
      user: undefined,
      account: undefined,
    } as any);

    expect(token).toMatchObject({
      email: "palafozanderson@gmail.com",
      id: "42",
      role: "admin",
      approvalStatus: "approved",
      deletedAt: null,
      avatarUrl: "https://cdn.example.com/avatar.webp",
      picture: "https://cdn.example.com/avatar.webp",
    });
    expect(mocks.findFirst).toHaveBeenCalledTimes(1);
  });

  it("propagates a pending approval status for a regular account", async () => {
    mocks.findFirst.mockResolvedValue({ id: 77, role: "user", approvalStatus: "pending", deletedAt: null, avatarUrl: null });

    const token = await jwtCallback?.({
      token: { email: "student@example.com" },
      user: undefined,
      account: undefined,
    } as any);

    expect(token).toMatchObject({
      id: "77",
      role: "user",
      approvalStatus: "pending",
      deletedAt: null,
    });
  });

  it("removes authorization claims when the role lookup fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.findFirst.mockRejectedValue(new Error("database unavailable"));

    const token = await jwtCallback?.({
      token: { email: "palafozanderson@gmail.com", id: "42", role: "admin", approvalStatus: "approved" },
      user: undefined,
      account: undefined,
    } as any);

    expect(token?.id).toBeUndefined();
    expect(token?.role).toBeUndefined();
    expect(token?.approvalStatus).toBeUndefined();
    expect(token?.deletedAt).toBeTruthy();
    expect(errorSpy).toHaveBeenCalledOnce();
  });

  it("never stores a Google refresh token and only stores access token for Calendar readonly", async () => {
    mocks.findFirst.mockResolvedValue({ id: 42, role: "user", approvalStatus: "approved", deletedAt: null, avatarUrl: null });

    const basic = await jwtCallback?.({
      token: { email: "aluno@example.com", refreshToken: "legado", accessToken: "antigo", scope: "openid" },
      user: { id: "42", email: "aluno@example.com" },
      account: { provider: "google", access_token: "novo", refresh_token: "nunca", scope: "openid email profile", expires_at: 9999999999 },
    } as any);
    expect(basic?.refreshToken).toBeUndefined();
    expect(basic?.accessToken).toBeUndefined();
    expect(basic?.scope).toBeUndefined();
    expect(basic?.provider).toBe("google");

    const calendar = await jwtCallback?.({
      token: { email: "aluno@example.com", refreshToken: "legado" },
      user: { id: "42", email: "aluno@example.com" },
      account: { provider: "google", access_token: "cal", refresh_token: "nunca", scope: "openid https://www.googleapis.com/auth/calendar.readonly", expires_at: 9999999999 },
    } as any);
    expect(calendar?.refreshToken).toBeUndefined();
    expect(calendar?.accessToken).toBe("cal");
    expect(calendar?.scope).toContain("calendar.readonly");
  });

  it("clears legacy Google access claims and provider when the session is invalidated", async () => {
    mocks.findFirst.mockResolvedValue(null);

    const token = await jwtCallback?.({
      token: {
        email: "aluno@example.com",
        provider: "google",
        accessToken: "cal",
        refreshToken: "legado",
        accessTokenExpires: 9999999999000,
        scope: "https://www.googleapis.com/auth/calendar.readonly",
      },
      user: undefined,
      account: undefined,
    } as any);

    expect(token?.id).toBeUndefined();
    expect(token?.provider).toBeUndefined();
    expect(token?.accessToken).toBeUndefined();
    expect(token?.refreshToken).toBeUndefined();
    expect(token?.accessTokenExpires).toBeUndefined();
    expect(token?.scope).toBeUndefined();
  });

  it("rejects Google sign-in for a soft-deleted account", async () => {
    mocks.findFirst.mockResolvedValue({ id: 88, email: "student@example.com", deletedAt: new Date(), role: "user" });

    const allowed = await signInCallback?.({
      user: { id: "88", email: "student@example.com", name: "Student" },
      account: { provider: "google", providerAccountId: "google-88" },
    } as any);

    expect(allowed).toBe(false);
  });

  it("denies sign-in when the authorization database lookup fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.findFirst.mockRejectedValue(new Error("database unavailable"));

    const allowed = await signInCallback?.({
      user: { id: "88", email: "student@example.com", name: "Student" },
      account: { provider: "google", providerAccountId: "google-88" },
    } as any);

    expect(allowed).toBe(false);
    expect(errorSpy).toHaveBeenCalledOnce();
  });

  it("copies the JWT role and id into the NextAuth session", async () => {
    const session = await sessionCallback?.({
      session: {
        user: {
          name: "Anderson Palafoz",
          email: "palafozanderson@gmail.com",
        },
      },
      token: { id: "42", role: "admin", approvalStatus: "approved", deletedAt: null, avatarUrl: "https://cdn.example.com/avatar.webp" },
    } as any);

    expect(session?.user).toMatchObject({
      id: "42",
      role: "admin",
      approvalStatus: "approved",
      avatarUrl: "https://cdn.example.com/avatar.webp",
      image: "https://cdn.example.com/avatar.webp",
    });
  });
});

describe("Google OAuth scope separation", () => {
  it("does not request Calendar during the basic sign-in flow", () => {
    const googleProvider = authOptions.providers.find((provider: any) => provider.id === "google") as any;
    if (!googleProvider) {
      expect(process.env.GOOGLE_CLIENT_ID).toBeFalsy();
      return;
    }
    expect(JSON.stringify(googleProvider)).not.toContain("calendar.readonly");
  });
});
