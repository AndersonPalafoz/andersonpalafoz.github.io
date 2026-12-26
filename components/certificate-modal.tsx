"use client";

import { useState } from "react";
import { Award, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { CERTIFICATE_DISCLAIMER } from "@/lib/consent-guardrails";

interface CertificateModalProps {
  courseId: number;
  courseName: string;
  percentage: number;
}

/**
 * Atalho de download na página do curso. Não é um segundo modelo de
 * certificado: a emissão automática já aconteceu na conclusão e esta ação
 * apenas confere/reutiliza o PDF único pela rota do aluno.
 */
export function CertificateModal({ courseId, courseName, percentage }: CertificateModalProps) {
  const [loading, setLoading] = useState(false);
  const completed = percentage >= 100;

  async function downloadCertificate() {
    // Abre a aba ainda no gesto do clique para o navegador não bloquear
    // o PDF depois da conferência assíncrona.
    const downloadTab = window.open("", "_blank");
    try {
      setLoading(true);
      const response = await fetch(`/api/certificate?courseId=${courseId}`, {
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "Não foi possível verificar o certificado.");
      }
      if (!payload?.eligible || !payload?.certificateUrl) {
        downloadTab?.close();
        toast.error(
          `O certificado de ${courseName} é liberado automaticamente ao concluir o curso.`,
        );
        return;
      }
      if (downloadTab) {
        downloadTab.opener = null;
        downloadTab.location.replace(payload.certificateUrl);
      } else {
        window.location.assign(payload.certificateUrl);
      }
    } catch (error) {
      downloadTab?.close();
      toast.error(
        error instanceof Error ? error.message : "Não foi possível baixar o certificado.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
    <Button
      type="button"
      onClick={downloadCertificate}
      disabled={loading || !completed}
      className={`min-h-12 w-full gap-2 text-base font-bold sm:w-auto ${
        completed
          ? "bg-success-600 text-white shadow-md hover:bg-success-700"
          : "cursor-not-allowed bg-muted text-muted-foreground"
      }`}
    >
      {loading ? (
        <Loader2 className="animate-spin" size={18} aria-hidden="true" />
      ) : completed ? (
        <Download size={18} aria-hidden="true" />
      ) : (
        <Award size={18} aria-hidden="true" />
      )}
      {completed ? "Baixar certificado (PDF)" : `Certificado após concluir (${percentage}%)`}
    </Button>
    <p className="max-w-sm text-sm leading-6 text-muted-foreground">{CERTIFICATE_DISCLAIMER}</p>
    </div>
  );
}
