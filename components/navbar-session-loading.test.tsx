/**
 * @vitest-environment jsdom
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  useSession: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  useSession: mocks.useSession,
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

vi.mock("@vercel/analytics", () => ({
  track: vi.fn(),
}));

import { Navbar } from "./navbar";

const authenticatedSession = {
  user: { name: "Anderson Palafoz", email: "professor@example.com" },
  expires: "2099-01-01T00:00:00.000Z",
};

function loginLinks(container: HTMLElement) {
  return Array.from(container.querySelectorAll('a[href="/login"]'));
}

describe("Navbar — flash de Entrar enquanto a sessão resolve", () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    mocks.useSession.mockReset();
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ items: [] }),
      }),
    );
  });

  it("loading sem sessão: esqueleto neutro, sem Entrar e sem link /login", () => {
    mocks.useSession.mockReturnValue({ data: null, status: "loading" });

    const { container } = render(<Navbar />);

    expect(screen.queryAllByText("Entrar")).toHaveLength(0);
    expect(screen.queryAllByText("Minha área")).toHaveLength(0);
    expect(loginLinks(container)).toHaveLength(0);
    // Desktop + barra móvel (o CSS esconde um dos dois por largura).
    expect(
      screen.getAllByRole("status", { name: "Verificando sua sessão" }).length,
    ).toBeGreaterThanOrEqual(2);
    // A navegação pública continua disponível durante a verificação.
    expect(screen.getAllByRole("link", { name: /Início/ }).length).toBeGreaterThan(0);
  });

  it("loading com o menu móvel aberto: também sem Entrar nem experimental", () => {
    mocks.useSession.mockReturnValue({ data: null, status: "loading" });

    const { container } = render(<Navbar />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir menu" }));

    expect(screen.queryAllByText("Entrar")).toHaveLength(0);
    expect(screen.queryAllByText("Aula experimental gratuita")).toHaveLength(0);
    expect(loginLinks(container)).toHaveLength(0);
    expect(
      screen.getAllByRole("status", { name: "Verificando sua sessão" }).length,
    ).toBeGreaterThanOrEqual(3);
  });

  it("unauthenticated: Entrar aparece normalmente, sem esqueleto", () => {
    mocks.useSession.mockReturnValue({ data: null, status: "unauthenticated" });

    const { container } = render(<Navbar />);

    expect(screen.getAllByText("Entrar").length).toBeGreaterThan(0);
    expect(loginLinks(container).length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("status", { name: "Verificando sua sessão" }),
    ).toBeNull();
  });

  it("authenticated: Minha área, sem Entrar e sem esqueleto", () => {
    mocks.useSession.mockReturnValue({
      data: authenticatedSession,
      status: "authenticated",
    });

    const { container } = render(<Navbar />);

    expect(screen.getAllByText("Minha área").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("Entrar")).toHaveLength(0);
    expect(loginLinks(container)).toHaveLength(0);
    expect(
      screen.queryByRole("status", { name: "Verificando sua sessão" }),
    ).toBeNull();
  });

  it("loading já com sessão (update): mantém a área logada, sem esqueleto", () => {
    mocks.useSession.mockReturnValue({
      data: authenticatedSession,
      status: "loading",
    });

    const { container } = render(<Navbar />);

    expect(screen.getAllByText("Minha área").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("Entrar")).toHaveLength(0);
    expect(loginLinks(container)).toHaveLength(0);
    expect(
      screen.queryByRole("status", { name: "Verificando sua sessão" }),
    ).toBeNull();
  });
});
