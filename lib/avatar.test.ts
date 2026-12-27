import { describe, expect, it } from "vitest";
import { afterEach, vi } from "vitest";
import { AVATAR_MAX_BYTES, avatarObjectPathFromUrl, validateAvatarInput } from "./avatar";

describe("avatar validation", () => {
  it("accepts supported image formats under the size limit", () => {
    expect(validateAvatarInput({ mimeType: "image/jpeg", size: 120_000 })).toEqual({ valid: true });
    expect(validateAvatarInput({ mimeType: "image/png", size: AVATAR_MAX_BYTES })).toEqual({ valid: true });
    expect(validateAvatarInput({ mimeType: "image/webp", size: 500_000 })).toEqual({ valid: true });
  });

  it("rejects unsupported formats", () => {
    const result = validateAvatarInput({ mimeType: "image/svg+xml", size: 20_000 });
    expect(result.valid).toBe(false);
    expect(result.error).toContain("JPG");
  });

  it("rejects files larger than 2 MB or empty files", () => {
    expect(validateAvatarInput({ mimeType: "image/png", size: AVATAR_MAX_BYTES + 1 }).valid).toBe(false);
    expect(validateAvatarInput({ mimeType: "image/png", size: 0 }).valid).toBe(false);
  });
});

describe("avatarObjectPathFromUrl (apagar foto antiga)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("extrai o objeto do próprio usuário neste bucket", () => {
    vi.stubEnv("SUPABASE_URL", "https://meuprojeto.supabase.co");
    expect(
      avatarObjectPathFromUrl(
        "https://meuprojeto.supabase.co/storage/v1/object/public/profile-avatars/users/7/abc-123.jpg",
        7,
      ),
    ).toBe("users/7/abc-123.jpg");
  });

  it("nunca aponta para foto de outro usuário, outro host ou URL do Google", () => {
    vi.stubEnv("SUPABASE_URL", "https://meuprojeto.supabase.co");
    const base = "https://meuprojeto.supabase.co/storage/v1/object/public/profile-avatars";
    expect(avatarObjectPathFromUrl(`${base}/users/8/abc.jpg`, 7)).toBeNull();
    expect(avatarObjectPathFromUrl("https://outro.supabase.co/storage/v1/object/public/profile-avatars/users/7/abc.jpg", 7)).toBeNull();
    expect(avatarObjectPathFromUrl("https://lh3.googleusercontent.com/abc", 7)).toBeNull();
    expect(avatarObjectPathFromUrl(null, 7)).toBeNull();
    expect(avatarObjectPathFromUrl(`${base}/users/7/../../etc.jpg`, 7)).toBeNull();
  });
});
