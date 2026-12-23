/**
 * @vitest-environment jsdom
 */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ListPagination } from "./list-pagination";

// Fase 2B expandida: paginação única das listas internas, render real
// (antes só contrato de texto de quem usa o componente).
describe("ListPagination", () => {
  afterEach(cleanup);

  it("não aparece quando há uma página só", () => {
    const { container } = render(<ListPagination page={1} totalPages={1} total={5} pageSize={20} onPageChange={vi.fn()} itemLabel="aulas" />);
    expect(container.firstChild).toBeNull();
  });

  it("mostra página, faixa e navega com rótulos acessíveis", () => {
    const onPageChange = vi.fn();
    render(<ListPagination page={2} totalPages={3} total={45} pageSize={20} onPageChange={onPageChange} itemLabel="aulas" />);
    expect(screen.getByRole("navigation", { name: "Paginação de aulas" })).toBeTruthy();
    expect(screen.getByText(/mostrando 21–40 de 45 aulas/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Página anterior de aulas" }));
    expect(onPageChange).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByRole("button", { name: "Próxima página de aulas" }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it("desabilita Anterior na primeira e Próxima na última, com alvo de toque >= 44px", () => {
    const { rerender } = render(<ListPagination page={1} totalPages={3} total={45} pageSize={20} onPageChange={vi.fn()} itemLabel="cupons" />);
    const anterior = screen.getByRole("button", { name: "Página anterior de cupons" });
    expect((anterior as HTMLButtonElement).disabled).toBe(true);
    expect(anterior.className).toContain("min-h-11");
    rerender(<ListPagination page={3} totalPages={3} total={45} pageSize={20} onPageChange={vi.fn()} itemLabel="cupons" />);
    expect((screen.getByRole("button", { name: "Próxima página de cupons" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/mostrando 41–45 de 45 cupons/)).toBeTruthy();
  });
});
