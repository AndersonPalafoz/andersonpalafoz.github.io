import { describe, expect, it } from "vitest";
import {
  formatPreviewElapsed,
  isPreviewRole,
  ROLE_PREVIEW_MAX_AGE_SECONDS,
  ROLE_PREVIEW_REFRESH_MS,
} from "./role-preview-shared";

describe("persistência do Ver como", () => {
  it("cookie acompanha a sessão de 7 dias e renova bem antes de vencer", () => {
    expect(ROLE_PREVIEW_MAX_AGE_SECONDS).toBe(7 * 24 * 60 * 60);
    expect(ROLE_PREVIEW_REFRESH_MS).toBeLessThan(ROLE_PREVIEW_MAX_AGE_SECONDS * 1000);
  });

  it("só aceita papéis de prévia conhecidos", () => {
    expect(isPreviewRole("student")).toBe(true);
    expect(isPreviewRole("professor")).toBe(true);
    expect(isPreviewRole("superadmin")).toBe(false);
    expect(isPreviewRole(null)).toBe(false);
  });

  it("avisa o tempo decorrido em linguagem clara", () => {
    const now = Date.UTC(2026, 11, 26, 12, 0, 0);
    expect(formatPreviewElapsed(null, now)).toBe("agora");
    expect(formatPreviewElapsed(now - 30_000, now)).toBe("há menos de 1 minuto");
    expect(formatPreviewElapsed(now - 5 * 60_000, now)).toBe("há 5 minutos");
    expect(formatPreviewElapsed(now - 95 * 60_000, now)).toBe("há 1h 35min");
    expect(formatPreviewElapsed(now - 26 * 60 * 60_000, now)).toBe("há 1 dia e 2h");
  });
});
