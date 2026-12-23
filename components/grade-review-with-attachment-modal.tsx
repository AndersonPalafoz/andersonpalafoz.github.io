"use client";

import { useState } from "react";
import { HelpCircle, Loader2, Send, Paperclip, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { useModalA11y } from "@/components/use-modal-a11y";

interface GradeReviewModalProps {
  gradeId: number;
  assessmentTitle: string;
  currentScore: string;
}

export function GradeReviewWithAttachmentModal({ gradeId, assessmentTitle, currentScore }: GradeReviewModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const panelRef = useModalA11y(isOpen, () => { if (!submitting && !uploading) setIsOpen(false); });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro no upload do arquivo");

      setAttachmentUrl(data.url);
      toast.success("Arquivo de evidência anexado com sucesso!");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao enviar arquivo.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setFormError("Digite a justificativa para a revisão antes de enviar.");
      toast.error("Por favor, digite a justificativa para a revisão.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/grades/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gradeId, reason, attachmentUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao solicitar revisão");
      toast.success("Solicitação de revisão enviada com sucesso!");
      setReason("");
      setAttachmentUrl("");
      setIsOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha ao enviar solicitação.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/25 dark:border-primary/30 bg-primary/5 dark:bg-primary/15 px-3 py-1.5 text-base font-bold text-primary dark:text-brand-300 transition hover:bg-primary/10"
      >
        <HelpCircle size={14} /> Solicitar Revisão (c/ Evidência)
      </button>

      {isOpen && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) setIsOpen(false); }}>
          <div ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="grade-review-title" aria-describedby="grade-review-context" className="modal-panel outline-none w-full max-w-md rounded-lg border border-border dark:border-border bg-white dark:bg-card p-6 shadow-xl space-y-6">
            <div>
              <h3 id="grade-review-title" className="text-lg font-black text-foreground dark:text-foreground">Solicitar Revisão com Evidência</h3>
              <p id="grade-review-context" className="text-base text-muted-foreground mt-1">
                Avaliação: <span className="font-bold text-foreground dark:text-muted-foreground">{assessmentTitle}</span> (Nota atual: {currentScore})
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="grade-review-reason" className="block text-base font-bold text-foreground dark:text-muted-foreground mb-1.5">
                  Justificativa / Motivo da Revisão <span aria-hidden="true" className="text-primary">*</span>
                </label>
                <textarea
                  id="grade-review-reason"
                  aria-invalid={Boolean(formError)}
                  aria-describedby={formError ? "grade-review-error" : undefined}
                  rows={3}
                  value={reason}
                  onChange={(e) => { setReason(e.target.value); if (formError) setFormError(""); }}
                  placeholder="Explique o motivo da revisão..."
                  className="w-full rounded-lg border border-border dark:border-border bg-muted/60 dark:bg-muted p-3 text-base text-foreground dark:text-foreground focus:border-brand-500 resize-y"
                  required
                />
              </div>

              <div>
                <span id="grade-review-attachment-label" className="block text-base font-bold text-foreground dark:text-muted-foreground mb-1.5">
                  Anexar Arquivo ou Imagem de Evidência (Opcional)
                </span>
                <div className="flex items-center gap-3">
                  <label htmlFor="grade-review-attachment" className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border dark:border-border bg-muted/60 dark:bg-muted/60 p-3 text-base text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-stone-800 transition focus-within:ring-2 focus-within:ring-primary">
                    {uploading ? (
                      <Loader2 size={16} className="animate-spin text-primary" />
                    ) : attachmentUrl ? (
                      <>
                        <Paperclip size={16} className="text-success-600" />
                        <span className="font-bold text-success-600 truncate max-w-[200px]">Evidência anexada</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud size={16} className="text-primary" />
                        <span>Selecionar arquivo ou imagem</span>
                      </>
                    )}
                    <input id="grade-review-attachment" type="file" onChange={handleFileUpload} className="sr-only" accept="image/*,.pdf,.doc,.docx" aria-labelledby="grade-review-attachment-label" />
                  </label>
                </div>
                {attachmentUrl && (
                  <p role="status" className="text-base text-success-700 dark:text-success-300 mt-1 break-all">Link do arquivo: {attachmentUrl}</p>
                )}
              </div>

              {formError && <p id="grade-review-error" role="alert" className="rounded-lg bg-primary/5 px-3 py-2 text-base font-semibold text-brand-800 dark:bg-primary/15 dark:text-brand-200">{formError}</p>}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="min-h-11 rounded-lg border-2 border-[#0B1F3A] px-4 py-2 text-base font-bold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploading || !reason.trim()}
                  aria-busy={submitting} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#B5121B] px-5 py-2 text-base font-black text-white shadow-[3px_3px_0_rgba(11,31,58,0.22)] transition hover:bg-[#8F0E15] disabled:opacity-60"
                >
                  {submitting ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
                  Enviar Solicitação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
