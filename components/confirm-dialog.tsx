'use client';

import { Loader2, ShieldAlert, X } from "lucide-react";
import { useModalA11y } from "@/components/use-modal-a11y";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  busyLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirmar exclusão",
  busyLabel = "Processando...",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const panelRef = useModalA11y(open, () => { if (!busy) onCancel(); });
  if (!open) return null;

  return (
    <div className="modal-overlay z-[70]" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
      <div ref={panelRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-description" className="modal-panel outline-none w-full max-w-md rounded-lg border border-border bg-card p-6 text-card-foreground shadow-2xl">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary dark:bg-brand-950/60 dark:text-brand-300"><ShieldAlert size={22} /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <h2 id="confirm-dialog-title" className="text-lg font-black">{title}</h2>
              <button type="button" onClick={onCancel} disabled={busy} aria-label="Fechar confirmação" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-60"><X size={18} aria-hidden="true" /></button>
            </div>
            <p id="confirm-dialog-description" className="mt-2 text-base leading-relaxed text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancel} disabled={busy} className="min-h-11 rounded-lg border-2 border-[#0B1F3A] px-4 text-base font-bold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white disabled:opacity-60 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Cancelar</button>
          <button type="button" onClick={onConfirm} disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-4 text-base font-bold text-white transition hover:bg-[#8F0E15] disabled:cursor-wait disabled:opacity-60" aria-busy={busy}>{busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}{busy ? busyLabel : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
