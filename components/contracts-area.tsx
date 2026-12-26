"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileSignature, Loader2, Search } from "lucide-react";

type Template = {
  key: string;
  title: string;
  summary: string;
  priceReference: string;
  pdfUrl: string;
};

type Copy = {
  enrollmentId: number;
  copyNumber: string;
  studentName: string;
  courseTitle: string;
  courseLevel: string | null;
  enrolledAt: string;
  status: string;
  priceReference: string;
  pdfUrl: string;
};

export default function ContractsArea({ mode }: { mode: "student" | "teacher" }) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [copies, setCopies] = useState<Copy[]>([]);
  const [version, setVersion] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/contracts", { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Não foi possível carregar os contratos.");
        if (!controller.signal.aborted) {
          setTemplates(payload.templates || []);
          setCopies(payload.copies || []);
          setVersion(payload.version || "");
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Erro ao carregar contratos.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return copies;
    return copies.filter((copy) =>
      `${copy.studentName} ${copy.courseTitle} ${copy.copyNumber}`.toLowerCase().includes(term),
    );
  }, [copies, search]);

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 p-4 sm:p-6">
      <header className="space-y-2">
        <h1 className="flex items-center gap-2 text-3xl font-black text-foreground">
          <FileSignature aria-hidden className="text-[#B5121B]" />
          {mode === "student" ? "Meus contratos" : "Contratos"}
        </h1>
        <p className="text-base leading-6 text-muted-foreground">
          {mode === "student"
            ? "Cada curso em que você está matriculado tem a sua cópia individual do contrato, em PDF, para baixar e guardar."
            : "Modelos de contrato e a cópia individual de cada aluno por curso, em PDF com logo, campos de preenchimento e assinaturas."}{" "}
          {version ? `Versão ${version}.` : ""}
        </p>
        <p className="text-base leading-6 text-muted-foreground">
          Modelos em linguagem clara, sujeitos a revisão jurídica antes do uso definitivo. O valor
          que vale é o confirmado na contratação.
        </p>
      </header>

      {loading ? (
        <p className="flex items-center gap-2 text-base text-muted-foreground">
          <Loader2 aria-hidden className="animate-spin" /> Carregando contratos…
        </p>
      ) : error ? (
        <p role="alert" className="text-base font-bold text-[#B5121B]">
          {error}
        </p>
      ) : (
        <>
          <section aria-labelledby="copias-contrato" className="space-y-4">
            <h2 id="copias-contrato" className="text-2xl font-black text-foreground">
              {mode === "student" ? "Minha cópia por curso" : "Cópia de cada aluno"}
            </h2>
            {mode === "teacher" && copies.length > 0 ? (
              <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3">
                <Search aria-hidden size={18} />
                <span className="sr-only">Buscar aluno, curso ou número da cópia</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar aluno, curso ou nº da cópia"
                  className="min-h-11 w-full bg-transparent text-base outline-none"
                />
              </label>
            ) : null}
            {filtered.length === 0 ? (
              <p className="text-base text-muted-foreground">
                {mode === "student"
                  ? "Você ainda não tem matrícula registrada, então ainda não há cópia individual. Os modelos abaixo mostram as condições de cada formato."
                  : "Nenhuma matrícula encontrada para gerar cópias."}
              </p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {filtered.map((copy) => (
                  <li key={copy.enrollmentId} className="rounded-2xl border border-border bg-card p-5">
                    <p className="text-base font-black text-foreground">{copy.courseTitle}</p>
                    <p className="mt-1 text-base text-muted-foreground">
                      {mode === "teacher" ? `${copy.studentName} · ` : ""}
                      Cópia {copy.copyNumber} · {copy.status}
                    </p>
                    <p className="text-base text-muted-foreground">
                      Matrícula em{" "}
                      {new Date(copy.enrolledAt).toLocaleDateString("pt-BR", {
                        timeZone: "America/Bahia",
                      })}{" "}
                      · preço de referência {copy.priceReference}
                    </p>
                    <a
                      href={copy.pdfUrl}
                      className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#B5121B] px-5 py-3 text-base font-black text-white hover:bg-[#8F0E15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
                    >
                      <Download aria-hidden size={18} /> Baixar minha cópia em PDF
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="modelos-contrato" className="space-y-4">
            <h2 id="modelos-contrato" className="text-2xl font-black text-foreground">
              Modelos por formato
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {templates.map((template) => (
                <li key={template.key} className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-base font-black text-foreground">{template.title}</p>
                  <p className="mt-1 text-base leading-6 text-muted-foreground">{template.summary}</p>
                  <p className="mt-1 text-base font-bold text-foreground">{template.priceReference}</p>
                  <a
                    href={template.pdfUrl}
                    className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-5 py-3 text-base font-black text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B5121B] focus-visible:ring-offset-2"
                  >
                    <Download aria-hidden size={18} /> Baixar modelo em PDF
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
