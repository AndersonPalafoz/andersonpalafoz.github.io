"use client";

import { useCallback, useEffect, useState } from "react";
import { Clock, Download, FileArchive, Loader2, RefreshCw } from "lucide-react";

type ZipExportItem = {
  id: number;
  filename: string;
  materialCount: number;
  totalBytes: number;
  createdAt: string | Date;
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TeacherZipHistory({ refreshTrigger }: { refreshTrigger?: number }) {
  const [items, setItems] = useState<ZipExportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [csvLoading, setCsvLoading] = useState(false);
  const [csvStatus, setCsvStatus] = useState<"idle" | "success" | "error">("idle");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/professor/zip-history", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || "Falha ao carregar histórico.");
      setItems(payload.exports || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido ao carregar histórico.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadHistory(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadHistory, refreshTrigger]);

  const exportCsv = async () => {
    if (csvLoading) return;
    setCsvLoading(true);
    setCsvStatus("idle");

    try {
      const response = await fetch("/api/professor/zip-history/csv", { cache: "no-store" });
      if (!response.ok) throw new Error("Falha ao exportar CSV.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `historico-exportacoes-zip-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setCsvStatus("success");
      window.setTimeout(() => setCsvStatus("idle"), 5000);
    } catch {
      setCsvStatus("error");
    } finally {
      setCsvLoading(false);
    }
  };

  return (
    <div className="mt-8 rounded-xl border border-border bg-card p-4 sm:p-6 text-card-foreground shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-semibold">Histórico de Exportações ZIP</h3>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <button
              onClick={exportCsv}
              disabled={csvLoading}
              aria-busy={csvLoading}
              className="inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-primary hover:text-primary/80 transition-colors px-2.5 py-1.5 rounded-lg border border-primary/30 hover:bg-primary/5 disabled:cursor-wait disabled:opacity-60"
              title={csvLoading ? "Gerando relatório CSV" : "Baixar relatório completo em CSV"}
            >
              {csvLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Download className="h-3.5 w-3.5" aria-hidden="true" />}
              {csvLoading ? "Gerando CSV…" : "Exportar CSV"}
            </button>
          )}
          <button
            onClick={loadHistory}
            disabled={loading}
            className="inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-muted-foreground hover:text-foreground transition-colors px-2.5 py-1.5 rounded-lg hover:bg-muted"
            title="Atualizar histórico"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
        </div>
      </div>

      {csvStatus === "success" && (
        <p className="mb-4 rounded-lg border border-success-200 bg-success-50 px-3 py-2 text-sm font-medium text-success-800 dark:border-success-900/50 dark:bg-success-950/30 dark:text-success-300" role="status" aria-live="polite">
          Relatório CSV baixado com sucesso.
        </p>
      )}
      {csvStatus === "error" && (
        <p className="mb-4 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2 text-sm font-medium text-brand-800 dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-300" role="alert">
          Não foi possível exportar o histórico em CSV. Tente novamente.
        </p>
      )}

      {loading && items.length === 0 ? (
        <div className="space-y-3 py-4" role="status" aria-busy="true"><p className="text-base text-muted-foreground">Carregando histórico de exportações…</p>
          <div className="h-10 w-full bg-muted/60 animate-pulse rounded-lg" />
          <div className="h-10 w-full bg-muted/60 animate-pulse rounded-lg" />
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 py-3"><p className="break-words text-base font-semibold text-destructive">{error}</p><button type="button" onClick={() => void loadHistory()} className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-base font-bold hover:bg-muted">Tentar novamente</button></div>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4 text-center">
          Nenhuma exportação de ZIP realizada recentemente. Os arquivos gerados aparecerão aqui.
        </p>
      ) : (
        <><p className="pb-2 text-base font-semibold text-muted-foreground md:hidden">Deslize a tabela para o lado para ver todas as colunas.</p>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Histórico de exportações ZIP, tabela com rolagem">
          <table className="w-full min-w-[36rem] text-base text-left"><caption className="sr-only">Histórico de arquivos gerados: arquivo, itens, tamanho e data</caption>
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
              <tr>
                <th scope="col" className="py-2.5 px-3 rounded-l-lg">Arquivo</th>
                <th scope="col" className="py-2.5 px-3">Itens</th>
                <th scope="col" className="py-2.5 px-3">Tamanho</th>
                <th scope="col" className="py-2.5 px-3 rounded-r-lg">Data e Hora</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                  <td className="py-3 px-3 font-medium"><span className="flex items-center gap-2">
                    <FileArchive className="h-4 w-4 text-primary shrink-0" />
                    <span className="break-all">{item.filename}</span></span></td>
                  <td className="py-3 px-3 text-muted-foreground">{item.materialCount} material(is)</td>
                  <td className="py-3 px-3 text-muted-foreground">{formatBytes(item.totalBytes)}</td>
                  <td className="py-3 px-3 text-muted-foreground text-xs">
                    {new Date(item.createdAt).toLocaleString("pt-BR", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></>
      )}
    </div>
  );
}
