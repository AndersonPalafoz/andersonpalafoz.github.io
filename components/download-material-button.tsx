"use client";

import { useState } from "react";
import { Download, Lock } from "lucide-react";

export function DownloadMaterialButton({ materialId }: { materialId: number }) {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleDownload = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/materials/${materialId}/download`, { method: "POST" });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success) {
        setErrorMessage(data.error || "Acesso negado. Este material é pago e requer autorização do administrador ou compra confirmada.");
        setLoading(false);
        return;
      }

      // Progresso
      try {
        const progressResponse = await fetch(`/api/materials/${materialId}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ completed: true }),
        });
        if (progressResponse.ok) {
          window.dispatchEvent(new CustomEvent("material-progress-updated", { detail: { materialId } }));
        }
      } catch {
        // Ignora erro de progresso
      }

      if (!data.fileUrl) {
        setErrorMessage("Arquivo ainda não disponível para este material.");
        return;
      }
      window.open(data.fileUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error("Erro ao baixar material:", err);
      setErrorMessage("Erro ao verificar autorização de download.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        aria-busy={loading}
        onClick={handleDownload}
        disabled={loading}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-8 py-3 text-base font-semibold text-white transition hover:bg-[#8F0E15] disabled:opacity-60 shadow-md shadow-primary/20 sm:w-auto"
      >
        <Download size={20} />
        {loading ? "Verificando Acesso..." : "Fazer Download Protegido"}
      </button>

      {errorMessage && (
        <div role="alert" className="flex items-center gap-2 bg-primary/5 dark:bg-primary/15 border border-primary/25 dark:border-brand-900 text-primary dark:text-brand-300 px-4 py-2.5 rounded-lg text-base font-semibold">
          <Lock size={15} className="shrink-0 text-primary" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
