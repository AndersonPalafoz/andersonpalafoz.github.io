/**
 * @vitest-environment jsdom
 */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ConfirmDialog } from "./confirm-dialog";

// Fase 2B expandida: diálogo de confirmação da marca (substitui o
// window.confirm), render real — fechado não existe, confirmar/cancelar
// chamam os callbacks, requireText trava até digitar certo, busy trava tudo.
describe("ConfirmDialog", () => {
  afterEach(cleanup);
  const base = { title: "Excluir comentário?", description: "Esta ação não pode ser desfeita." };

  it("fechado não renderiza nada", () => {
    const { container } = render(<ConfirmDialog open={false} {...base} onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it("aberto é alertdialog rotulado; confirmar e cancelar chamam os callbacks", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<ConfirmDialog open {...base} confirmLabel="Excluir" onConfirm={onConfirm} onCancel={onCancel} />);
    expect(screen.getByRole("alertdialog", { name: "Excluir comentário?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("requireText só libera o confirmar com o texto exato (sem diferenciar caixa)", () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        {...base}
        confirmLabel="Excluir definitivamente"
        requireText="aluno@example.com"
        requireTextLabel="Digite o e-mail da conta para confirmar"
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );
    const confirmar = screen.getByRole("button", { name: "Excluir definitivamente" });
    expect((confirmar as HTMLButtonElement).disabled).toBe(true);
    const campo = screen.getByLabelText("Digite o e-mail da conta para confirmar");
    fireEvent.change(campo, { target: { value: "outro@example.com" } });
    expect((confirmar as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("O texto digitado ainda não confere.")).toBeTruthy();
    fireEvent.change(campo, { target: { value: "ALUNO@example.com" } });
    expect((confirmar as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(confirmar);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("busy trava confirmar/cancelar e mostra o rótulo de processamento", () => {
    render(<ConfirmDialog open {...base} busy busyLabel="Excluindo..." onConfirm={vi.fn()} onCancel={vi.fn()} />);
    expect((screen.getByRole("button", { name: "Excluindo..." }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Cancelar" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Fechar confirmação" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
