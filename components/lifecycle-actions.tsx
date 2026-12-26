"use client";

import { useState } from "react";
import { Archive, Loader2, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";

export type LifecycleEntity =
  | "lesson"
  | "module"
  | "activity"
  | "attendance"
  | "external_attendance"
  | "offer_attendance"
  | "grade"
  | "offer"
  | "external_class";

type Action = "archive" | "restore" | "permanent_delete";

export function LifecycleActions({
  entity,
  id,
  label,
  archived,
  onChanged,
}: {
  entity: LifecycleEntity;
  id: number;
  label: string;
  archived?: boolean;
  onChanged?: () => void | Promise<void>;
}) {
  const [pending, setPending] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: Action) {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/lifecycle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity,
          id,
          action,
          confirmText: action === "permanent_delete" ? "EXCLUIR" : undefined,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível concluir a ação.");
      toast.success(
        action === "archive"
          ? `${label} arquivado. Dá para restaurar.`
          : action === "restore"
            ? `${label} restaurado.`
            : `${label} excluído definitivamente do banco.`,
      );
      setPending(null);
      await onChanged?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível concluir a ação.");
    } finally {
      setBusy(false);
    }
  }

  const buttonClass =
    "inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 py-2 text-base font-bold disabled:opacity-60";

  return (
    <>
      {archived ? (
        <>
          <button type="button" disabled={busy} onClick={() => setPending("restore")} className={`${buttonClass} border-success-200 text-success-700 hover:bg-success-50`}>
            <RotateCcw size={15} aria-hidden="true" /> Restaurar
          </button>
          <button type="button" disabled={busy} onClick={() => setPending("permanent_delete")} className={`${buttonClass} border-destructive/30 text-destructive hover:bg-destructive/10`}>
            <Trash2 size={15} aria-hidden="true" /> Excluir definitivamente
          </button>
        </>
      ) : (
        <button type="button" disabled={busy} onClick={() => setPending("archive")} className={`${buttonClass} border-warn-200 text-warn-700 hover:bg-warn-50`}>
          <Archive size={15} aria-hidden="true" /> Arquivar
        </button>
      )}
      <ConfirmDialog
        open={pending !== null}
        title={
          pending === "permanent_delete"
            ? `Excluir ${label} definitivamente?`
            : pending === "restore"
              ? `Restaurar ${label}?`
              : `Arquivar ${label}?`
        }
        description={
          pending === "permanent_delete"
            ? "Isso apaga o registro e os dependentes do banco de dados, sem volta. O registro de auditoria da exclusão fica guardado."
            : pending === "restore"
              ? "O registro volta para as listas ativas."
              : "O registro sai das listas ativas, mas fica guardado e pode ser restaurado. Excluir do banco é outra ação, depois de arquivar."
        }
        confirmLabel={
          pending === "permanent_delete" ? "Excluir definitivamente" : pending === "restore" ? "Restaurar" : "Arquivar"
        }
        busy={busy}
        busyLabel="Processando…"
        requireText={pending === "permanent_delete" ? "EXCLUIR" : undefined}
        requireTextLabel="Digite EXCLUIR para confirmar"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) void run(pending);
        }}
      />
      {busy && <Loader2 className="animate-spin" size={16} aria-label="Processando" />}
    </>
  );
}
