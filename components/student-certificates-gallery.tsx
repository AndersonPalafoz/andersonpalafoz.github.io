"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Copy, Download, Eye, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { CertificateShareButton } from "@/components/certificate-share-button";
import { CertificateVerificationQr } from "@/components/certificate-verification-qr";
import { EmptyState } from "@/components/empty-state";
import { toast } from "sonner";
import { ListPagination, useListPagination } from "@/components/list-pagination";

type CertificateItem = {
  id: number;
  courseTitle: string;
  level: string;
  certificateCode: string | null;
  issuedAt: string;
  certificateUrl: string | null;
  downloadUrl?: string | null;
};

export function StudentCertificatesGallery() {
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [batchDownloading, setBatchDownloading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function fetchCertificates() {
      try {
        const response = await fetch("/api/user/certificates", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(data?.error || "Não foi possível carregar seus certificados.");
        }
        setCertificates(Array.isArray(data?.certificates) ? data.certificates : []);
      } catch (fetchError) {
        if (controller.signal.aborted) return;
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Não foi possível carregar seus certificados.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void fetchCertificates();
    return () => controller.abort();
  }, [reloadKey]);

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Código do certificado copiado.");
    } catch {
      toast.error("Não foi possível copiar o código.");
    }
  }

  const levels = useMemo(
    () => Array.from(new Set(certificates.map(cert => cert.level).filter(Boolean))).sort(),
    [certificates],
  );

  const filteredCertificates = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLocaleLowerCase("pt-BR");
    return certificates
      .filter(cert => {
        const matchesSearch =
          !normalizedSearch ||
          cert.courseTitle.toLocaleLowerCase("pt-BR").includes(normalizedSearch) ||
          Boolean(cert.certificateCode?.toLocaleLowerCase("pt-BR").includes(normalizedSearch));
        const matchesLevel = levelFilter === "all" || cert.level === levelFilter;
        return matchesSearch && matchesLevel;
      })
      .sort((a, b) => {
        const difference = new Date(a.issuedAt).getTime() - new Date(b.issuedAt).getTime();
        return sortOrder === "newest" ? -difference : difference;
      });
  }, [certificates, levelFilter, searchQuery, sortOrder]);

  const pagination = useListPagination(filteredCertificates, 20, [searchQuery, levelFilter, sortOrder]);

  async function handleDownloadAll() {
    if (certificates.length === 0 || batchDownloading) return;
    setBatchDownloading(true);
    try {
      const response = await fetch("/api/user/certificates/batch-download", {
        method: "GET",
        cache: "no-store",
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || "Não foi possível preparar o download.");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `meus-certificados-${Date.now()}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Todos os seus certificados foram reunidos em um ZIP.");
    } catch (downloadError) {
      toast.error(
        downloadError instanceof Error
          ? downloadError.message
          : "Não foi possível baixar os certificados.",
      );
    } finally {
      setBatchDownloading(false);
    }
  }

  if (loading) {
    return (
      <div role="status" aria-live="polite" className="surface-card flex items-center justify-center p-12 text-base font-semibold text-muted-foreground">
        <Award className="mr-2 animate-spin text-primary" size={20} aria-hidden="true" />
        Carregando certificados…
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-base font-semibold text-destructive" role="alert">
        <p>{error}</p>
        <button
          type="button"
          onClick={() => { setLoading(true); setError(null); setReloadKey(key => key + 1); }}
          className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-destructive/40 px-4 py-3 text-base font-bold text-destructive transition hover:bg-destructive/10"
        >
          <RotateCcw size={16} aria-hidden="true" /> Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-black text-foreground">Certificados de conclusão</h2>
          <p className="text-base text-muted-foreground">
            Gerados automaticamente quando você conclui um curso.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadAll}
          disabled={batchDownloading || certificates.length === 0}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-base font-bold text-primary transition hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-primary/30 dark:bg-brand-950/30 dark:text-brand-300"
        >
          <Download size={16} aria-hidden="true" />
          {batchDownloading ? "Preparando ZIP…" : "Baixar todos em ZIP"}
        </button>
      </div>

      <div className="surface-card grid gap-4 rounded-2xl border border-border/70 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="relative sm:col-span-2">
          <span className="sr-only">Buscar certificado</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            placeholder="Buscar por curso ou código"
            className="min-h-12 w-full rounded-xl border border-border bg-background py-3 pl-11 pr-4 text-base font-semibold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
        </label>
        <select
          value={levelFilter}
          onChange={event => setLevelFilter(event.target.value)}
          aria-label="Filtrar certificados por nível"
          className="min-h-12 w-full rounded-xl border border-border bg-background px-4 py-3 text-base font-semibold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
        >
          <option value="all">Todos os níveis</option>
          {levels.map(level => (
            <option key={level} value={level}>{level}</option>
          ))}
        </select>
        <select
          value={sortOrder}
          onChange={event => setSortOrder(event.target.value as "newest" | "oldest")}
          aria-label="Ordenar certificados por data de emissão"
          className="min-h-12 w-full rounded-xl border border-border bg-background px-4 py-3 text-base font-semibold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
        >
          <option value="newest">Mais recentes primeiro</option>
          <option value="oldest">Mais antigos primeiro</option>
        </select>
      </div>

      {filteredCertificates.length === 0 ? (
        <EmptyState
          icon={<Award size={24} aria-hidden="true" />}
          title="Nenhum certificado encontrado"
          description={
            certificates.length
              ? "Ajuste a busca ou o filtro para localizar outro certificado."
              : "Ao concluir um curso, seu certificado aparecerá aqui automaticamente."
          }
          className="p-12"
          action={certificates.length ? <button type="button" onClick={() => { setSearchQuery(""); setLevelFilter("all"); }} className="inline-flex min-h-11 items-center justify-center rounded-lg border-2 border-[#0B1F3A] px-5 py-3 text-base font-black text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Limpar busca e filtro</button> : undefined}
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {pagination.pageItems.map(cert => {
            const downloadUrl = cert.downloadUrl || cert.certificateUrl;
            const shareUrl = cert.certificateCode
              ? `/verificar/${encodeURIComponent(cert.certificateCode)}`
              : downloadUrl;
            return (
              <article
                key={cert.id}
                className="surface-card flex flex-col justify-between border border-border/70 p-6 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-base font-black text-primary dark:bg-brand-950/50 dark:text-brand-300">
                      <ShieldCheck size={16} aria-hidden="true" /> Nível {cert.level}
                    </span>
                    <span className="text-base text-muted-foreground">
                      Emitido em {new Date(cert.issuedAt).toLocaleDateString("pt-BR", { timeZone: "America/Bahia" })}
                    </span>
                  </div>
                  <h3 className="break-words text-lg font-black text-foreground">{cert.courseTitle}</h3>
                  <p className="break-all font-mono text-base text-muted-foreground">
                    Código: {cert.certificateCode || "não registrado"}
                  </p>
                  <CertificateVerificationQr code={cert.certificateCode} compact />
                </div>

                <div className="mt-6 space-y-4 border-t border-border/60 pt-4">
                  {downloadUrl ? (
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-primary/30 px-4 py-3 text-base font-bold text-primary transition hover:bg-primary/10"
                      >
                        <Eye size={16} aria-hidden="true" /> Visualizar PDF
                      </a>
                      <a
                        href={downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-base font-bold text-white transition hover:bg-primary/90"
                      >
                        <Download size={16} aria-hidden="true" /> Baixar PDF
                      </a>
                      {cert.certificateCode ? (
                        <button
                          type="button"
                          onClick={() => void handleCopyCode(cert.certificateCode!)}
                          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border px-4 py-3 text-base font-bold text-foreground transition hover:bg-muted"
                        >
                          <Copy size={16} aria-hidden="true" /> Copiar código
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-base font-semibold text-destructive">
                      PDF não encontrado neste registro.
                    </p>
                  )}
                  {cert.certificateCode ? (
                    <a
                      href={`/verificar/${encodeURIComponent(cert.certificateCode)}`}
                      className="flex min-h-11 items-center gap-2 text-base font-bold text-primary hover:text-brand-800 dark:text-brand-300"
                    >
                      <ShieldCheck size={16} aria-hidden="true" /> Validar autenticidade
                    </a>
                  ) : null}
                  <div>
                    <p className="mb-2 text-base font-bold text-muted-foreground">Compartilhar conquista</p>
                    <CertificateShareButton certificateUrl={shareUrl} courseTitle={cert.courseTitle} />
                  </div>
                </div>
              </article>
            );
          })}
          <div className="md:col-span-2">
            <ListPagination {...pagination} onPageChange={pagination.setPage} itemLabel="certificados" />
          </div>
        </div>
      )}
    </div>
  );
}
