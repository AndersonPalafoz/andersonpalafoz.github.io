"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Download, RotateCcw, Search, ShieldCheck, TriangleAlert } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListPagination, useListPagination } from "@/components/list-pagination";

type IssuedCertificate = {
  id: number;
  studentName: string;
  courseTitle: string;
  level: string | null;
  certificateCode: string | null;
  issuedAt: string | null;
  hasPdf: boolean;
  status: "available" | "pdf-missing" | "revoked";
  revoked?: boolean;
  downloadUrl: string | null;
};

function formatDate(value: string | null) {
  if (!value) return "Data não registrada";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Data não registrada"
    : date.toLocaleDateString("pt-BR", { timeZone: "America/Bahia" });
}

export function CertificateIssuedList({ teacherView = false }: { teacherView?: boolean }) {
  const [certificates, setCertificates] = useState<IssuedCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const [pendingToggle, setPendingToggle] = useState<IssuedCertificate | null>(null);
  async function toggleRevoked(certificate: IssuedCertificate) {
    setBusyId(certificate.id);
    try {
      const response = await fetch(`/api/admin/certificates/${certificate.id}/revoke`, {
        method: certificate.revoked ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: certificate.revoked ? undefined : JSON.stringify({}),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error || "Não foi possível concluir a ação.");
      setCertificates(current => current.map(item =>
        item.id === certificate.id
          ? { ...item, revoked: !certificate.revoked, status: !certificate.revoked ? "revoked" : item.hasPdf ? "available" : "pdf-missing" }
          : item,
      ));
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Não foi possível concluir a ação.");
    } finally {
      setBusyId(null);
    }
  }
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(
          `/api/admin/certificates${teacherView ? "?view=teacher" : ""}`,
          { cache: "no-store", signal: controller.signal },
        );
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload?.error || "Não foi possível carregar os certificados emitidos.");
        }
        setCertificates(Array.isArray(payload?.certificates) ? payload.certificates : []);
      } catch (loadError) {
        if (controller.signal.aborted) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Não foi possível carregar os certificados emitidos.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [teacherView, reloadKey]);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return certificates;
    return certificates.filter(certificate =>
      [certificate.studentName, certificate.courseTitle, certificate.certificateCode || ""]
        .join(" ")
        .toLocaleLowerCase("pt-BR")
        .includes(term),
    );
  }, [certificates, search]);

  const pagination = useListPagination(filtered, 20, [search]);

  return (
    <section className="space-y-5" aria-labelledby="certificados-emitidos">
      <div className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-2">
            <h2 id="certificados-emitidos" className="flex items-center gap-2 text-2xl font-black text-foreground">
              <Award className="text-primary" aria-hidden="true" /> Certificados emitidos
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground">
              O certificado é gerado automaticamente, em um único modelo, quando o aluno conclui o curso.
              Esta lista é somente para consulta e download.
            </p>
          </div>
          <label className="relative block w-full lg:max-w-sm">
            <span className="sr-only">Buscar certificado emitido</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Buscar aluno, curso ou código"
              className="min-h-12 w-full rounded-full border border-border bg-background py-3 pl-11 pr-4 text-base font-semibold text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
            />
          </label>
        </div>
      </div>

      {loading ? (
        <div role="status" aria-busy="true" className="rounded-lg border border-border bg-card p-5 sm:p-8 text-center text-base font-semibold text-muted-foreground">
          Carregando certificados emitidos…
        </div>
      ) : error ? (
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
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-5 sm:p-8 text-center">
          <Award className="mx-auto text-primary" size={32} aria-hidden="true" />
          <h3 className="mt-3 text-xl font-black text-foreground">Nenhum certificado encontrado</h3>
          <p className="mt-2 text-base text-muted-foreground">
            {certificates.length
              ? "Ajuste a busca para localizar outro certificado."
              : "Quando um aluno concluir um curso, o certificado aparecerá aqui automaticamente."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {pagination.pageItems.map(certificate => (
            <article
              key={certificate.id}
              className="rounded-lg border border-border bg-card p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <h3 className="break-words text-xl font-black text-foreground">
                    {certificate.studentName}
                  </h3>
                  <p className="break-words text-base font-semibold text-muted-foreground">
                    {certificate.courseTitle}
                    {certificate.level ? ` · Nível ${certificate.level}` : ""}
                  </p>
                  <p className="break-all text-base text-muted-foreground">
                    Emitido em {formatDate(certificate.issuedAt)}
                    {certificate.certificateCode ? ` · Código ${certificate.certificateCode}` : " · Código não registrado"}
                  </p>
                  {certificate.revoked ? (
                    <p className="inline-flex items-center gap-2 text-base font-bold text-destructive">
                      <TriangleAlert size={18} aria-hidden="true" /> Certificado revogado
                    </p>
                  ) : certificate.hasPdf ? (
                    <p className="inline-flex items-center gap-2 text-base font-bold text-success-700 dark:text-success-300">
                      <ShieldCheck size={18} aria-hidden="true" /> PDF disponível
                    </p>
                  ) : (
                    <p className="inline-flex items-center gap-2 text-base font-bold text-destructive">
                      <TriangleAlert size={18} aria-hidden="true" /> PDF não encontrado neste registro
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3">
                {certificate.downloadUrl ? (
                  <a
                    href={certificate.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-base font-black text-white transition hover:bg-primary/90"
                  >
                    <Download size={18} aria-hidden="true" /> Baixar PDF
                  </a>
                ) : null}
                {!teacherView ? (
                  <button
                    type="button"
                    disabled={busyId === certificate.id}
                    onClick={() => setPendingToggle(certificate)}
                    className="inline-flex min-h-12 items-center justify-center rounded-full border border-destructive/40 px-5 py-3 text-base font-black text-destructive transition hover:bg-destructive/5 disabled:opacity-50"
                  >
                    {busyId === certificate.id ? "Aguarde…" : certificate.revoked ? "Reativar" : "Revogar"}
                  </button>
                ) : null}
                </div>
              </div>
            </article>
          ))}
          <ListPagination {...pagination} onPageChange={pagination.setPage} itemLabel="certificados" />
        </div>
      )}
      <ConfirmDialog open={pendingToggle !== null} title={pendingToggle?.revoked ? "Reativar certificado?" : "Revogar certificado?"} description={pendingToggle ? `Deseja ${pendingToggle.revoked ? "reativar" : "revogar"} o certificado de ${pendingToggle.studentName}?` : ""} confirmLabel={pendingToggle?.revoked ? "Reativar certificado" : "Revogar certificado"} busyLabel="Aguarde…" busy={pendingToggle !== null && busyId === pendingToggle.id} onCancel={() => setPendingToggle(null)} onConfirm={() => { const certificate = pendingToggle; setPendingToggle(null); if (certificate) void toggleRevoked(certificate); }} />
    </section>
  );
}
