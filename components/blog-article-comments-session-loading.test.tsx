/**
 * @vitest-environment jsdom
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  useSession: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  useSession: mocks.useSession,
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import { BlogArticleComments } from "./blog-article-comments";

describe("BlogArticleComments — flash de Entrar enquanto a sessão resolve", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    mocks.useSession.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ comments: [] }),
      }),
    );
  });

  it("loading sem sessão: esqueleto neutro, sem Faça login nem Entrar", () => {
    mocks.useSession.mockReturnValue({ data: null, status: "loading" });

    const { container } = render(<BlogArticleComments articleId={1} />);

    expect(screen.queryAllByText(/Faça login para comentar/)).toHaveLength(0);
    expect(screen.queryAllByText("Entrar")).toHaveLength(0);
    expect(container.querySelectorAll('a[href="/login"]')).toHaveLength(0);
    expect(
      screen.getByRole("status", { name: "Verificando sua sessão" }),
    ).toBeDefined();
  });

  it("unauthenticated: convite de login aparece normalmente", () => {
    mocks.useSession.mockReturnValue({ data: null, status: "unauthenticated" });

    const { container } = render(<BlogArticleComments articleId={1} />);

    expect(screen.getByText(/Faça login para comentar/)).toBeDefined();
    expect(container.querySelectorAll('a[href="/login"]').length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("status", { name: "Verificando sua sessão" }),
    ).toBeNull();
  });
});
