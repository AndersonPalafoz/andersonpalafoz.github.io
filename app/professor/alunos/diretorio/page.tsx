"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Loader2, RefreshCw, Upload } from "lucide-react";
import { toast } from "sonner";
import { parseCsv } from "@/lib/student-record";

interface StudentSummary {
  key: string;
  name: string;
  socialName: string | null;
  email: string | null;
  studentIdNumber: string | null;
  status: string;
  approvalStatus: string | null;
  turmas: Array<{ title: string; contextLabel: string; status: string }>;
  paymentOverdue: boolean;
  certificatePending: boolean;
  lastActivityAt: string | null;
}

interface TurmaOption {
  key: string;
  label: string;
  offerId: number | null;
  classId: number | null;
  studentCount: number;
}

interface ImportPreview {
  validCount: number;
  errorCount: number;
  errors: Array<{ row: number; message: string }>;
  rows: Array<{
    row: number;
    name: string;
    email: string | null;
    matched: boolean;
    matchedName: string | null;
    warning: string | null;
    date: string | null;
    attendanceStatus: string | null;
    assessmentTitle: string | null;
    score: string | null;
  }>;
}

const card = "rounded-lg border border-border bg-white p-6 shadow-sm dark:border-border dark:bg-card";
const input =
  "min-h-11 w-full rounded-lg border border-border bg-white px-3 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 dark:border-border dark:bg-background dark:text-foreground";
const statusLabels: Record<string, string> = { pending: "Solicitação pendente", active: "Ativo", completed: "Concluído", inactive: "Inativo", cancelled: "Cancelado" };
const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-base font-bold text-white hover:bg-[#8F0E15] disabled:opacity-60";
const ghostButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-4 text-base font-semibold text-primary hover:border-primary/40 disabled:opacity-60";

export default function DiretorioAlunosPage() {
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [turmas, setTurmas] = useState<TurmaOption[]>([]);
  const [contexts, setContexts] = useState<Array<{ id: string; label: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [turma, setTurma] = useState("");
  const [tipo, setTipo] = useState("");
  const [status, setStatus] = useState("");
  const [pagamentoAtrasado, setPagamentoAtrasado] = useState(false);
  const [certificadoPendente, setCertificadoPendente] = useState(false);
  const [inativo, setInativo] = useState("");

  const [importKind, setImportKind] = useState<"alunos" | "presenca" | "notas">("alunos");
  const [importTurmaKey, setImportTurmaKey] = useState("");
  const [importRows, setImportRows] = useState<Array<Record<string, unknown>>>([]);
  const [importFileName, setImportFileName] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importBusy, setImportBusy] = useState(false);

  const filterParams = useMemo(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (turma) params.set("turma", turma);
    if (tipo) params.set("tipo", tipo);
    if (status) params.set("status", status);
    if (pagamentoAtrasado) params.set("pagamentoAtrasado", "1");
    if (certificadoPendente) params.set("certificadoPendente", "1");
    if (inativo) params.set("inativo", inativo);
    return params;
  }, [query, turma, tipo, status, pagamentoAtrasado, certificadoPendente, inativo]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/professor/student-records?${filterParams}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao carregar alunos");
      setStudents(data.students || []);
      setTurmas(data.turmas || []);
      setContexts(data.contexts || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar alunos");
    } finally {
      setLoading(false);
    }
  }, [filterParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const exportUrl = (dataset: string, format: string) => {
    const params = new URLSearchParams(filterParams);
    params.set("dataset", dataset);
    params.set("format", format);
    return `/api/professor/student-records?${params}`;
  };

  const readImportFile = async (file: File) => {
    setPreview(null);
    setImportFileName(file.name);
    try {
      if (/\.xlsx$/i.test(file.name)) {
        // Lazy: o leitor XLSX só entra no bundle ao importar arquivo.
        const { readXlsxRows } = await import("@/lib/xlsx-lite");
        const rows = readXlsxRows(await file.arrayBuffer());
        setImportRows(rows);
        toast.success(`${rows.length} linhas lidas de ${file.name}. Confira o preview antes de gravar.`);
      } else {
        const rows = parseCsv(await file.text());
        setImportRows(rows);
        toast.success(`${rows.length} linhas lidas de ${file.name}. Confira o preview antes de gravar.`);
      }
    } catch {
      setImportRows([]);
      toast.error("Não foi possível ler o arquivo. Use CSV ou XLSX com cabeçalho na primeira linha.");
    }
  };

  const importPayload = (confirm: boolean) => {
    const selected = turmas.find((option) => option.key === importTurmaKey);
    return {
      kind: importKind,
      offerId: selected?.offerId ?? null,
      classId: selected?.offerId ? null : selected?.classId ?? null,
      rows: importRows,
      confirm,
    };
  };

  const runImport = async (confirm: boolean) => {
    if (!importTurmaKey) {
      toast.error("Selecione a turma/oferta de destino da importação.");
      return;
    }
    if (!importRows.length) {
      toast.error("Selecione um arquivo CSV ou XLSX com linhas.");
      return;
    }
    setImportBusy(true);
    try {
      const response = await fetch("/api/professor/student-records/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(importPayload(confirm)),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha na importação");
      if (!confirm) {
        setPreview(data);
        toast.success("Preview pronto: nada foi gravado ainda.");
      } else {
        toast.success(
          `Importação concluída: ${data.imported} ${data.imported === 1 ? "importado" : "importados"}, ${data.updated} ${data.updated === 1 ? "já existente" : "já existentes"}, ${data.skipped} ${data.skipped === 1 ? "ignorado" : "ignorados"}.`,
        );
        setPreview(null);
        setImportRows([]);
        setImportFileName("");
        await load();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha na importação");
    } finally {
      setImportBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-muted/60 px-4 py-8 text-base text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className={card}>
          <Link href="/professor" className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-primary hover:underline">
            <ArrowLeft size={18} aria-hidden="true" /> Voltar ao painel do professor
          </Link>
          <p className="section-kicker mt-2">Alunos</p>
          <h1 className="mt-2 text-3xl font-bold">Diretório e ficha única</h1>
          <p className="mt-2 max-w-3xl text-base text-muted-foreground dark:text-muted-foreground">
            Cada aluno aparece uma vez, mesmo em vários cursos e turmas. Abra a ficha para presença, notas,
            tarefas, speaking, certificados, pagamento, comunicação e histórico na mesma página.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/professor/alunos" className={ghostButton}>Solicitações de alunos</Link>
            <button type="button" onClick={() => void load()} className={ghostButton}>
              <RefreshCw size={18} aria-hidden="true" className={loading ? "animate-spin" : ""} /> Atualizar
            </button>
          </div>
        </header>

        {error && (
          <p role="alert" className="rounded-lg border border-primary/25 bg-white px-4 py-3 text-base font-semibold text-primary dark:bg-card">
            {error}
          </p>
        )}

        <section className={card} aria-labelledby="filtros">
          <h2 id="filtros" className="text-2xl font-bold">Filtros</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            <label className="block text-base font-semibold">
              Nome, e-mail ou matrícula
              <input className={`${input} mt-1`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar aluno" />
            </label>
            <label className="block text-base font-semibold">
              Turma
              <select className={`${input} mt-1`} value={turma} onChange={(event) => setTurma(event.target.value)}>
                <option value="">Todas as turmas</option>
                {turmas.map((option) => (
                  <option key={option.key} value={option.key}>{option.label} · {option.studentCount} {option.studentCount === 1 ? "aluno" : "alunos"}</option>
                ))}
              </select>
            </label>
            <label className="block text-base font-semibold">
              Tipo de curso
              <select className={`${input} mt-1`} value={tipo} onChange={(event) => setTipo(event.target.value)}>
                <option value="">Todos os tipos</option>
                {contexts.map((context) => (
                  <option key={context.id} value={context.id}>{context.label}</option>
                ))}
              </select>
            </label>
            <label className="block text-base font-semibold">
              Status
              <select className={`${input} mt-1`} value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">Todos</option>
                <option value="pending">Solicitação pendente</option>
                <option value="active">Ativo</option>
                <option value="completed">Concluído</option>
                <option value="inactive">Inativo</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </label>
            <label className="block text-base font-semibold">
              Última atividade
              <select className={`${input} mt-1`} value={inativo} onChange={(event) => setInativo(event.target.value)}>
                <option value="">Qualquer</option>
                <option value="7">Sem atividade há 7+ dias</option>
                <option value="30">Sem atividade há 30+ dias</option>
                <option value="90">Sem atividade há 90+ dias</option>
                <option value="never">Nunca teve atividade registrada</option>
              </select>
            </label>
            <div className="space-y-2 pt-1 text-base font-semibold">
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={pagamentoAtrasado} onChange={(event) => setPagamentoAtrasado(event.target.checked)} />
                Pagamento atrasado (sem confirmação após a carência)
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={certificadoPendente} onChange={(event) => setCertificadoPendente(event.target.checked)} />
                Certificado pendente
              </label>
            </div>
          </div>
        </section>

        <section className={card} aria-labelledby="lista">
          <h2 id="lista" className="text-2xl font-bold">Alunos ({loading || error ? "—" : students.length})</h2>
          {loading ? (
            <p className="mt-3 flex items-center gap-2 text-base" role="status" aria-busy="true">
              <Loader2 className="animate-spin" size={20} aria-hidden="true" /> Carregando alunos…
            </p>
          ) : students.length === 0 ? (
            <p className="mt-3 text-base text-muted-foreground dark:text-muted-foreground">
              Nenhum aluno com estes filtros no seu alcance de turmas.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border dark:divide-border">
              {students.map((student) => (
                <li key={student.key} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="break-words text-base font-bold">{student.socialName || student.name}</p>
                    <p className="break-all text-base text-muted-foreground dark:text-muted-foreground">
                      {student.email || "Sem conta vinculada"}
                      {student.studentIdNumber ? ` · matrícula ${student.studentIdNumber}` : ""}
                      {` · status: ${statusLabels[student.status] ?? student.status}`}
                      {student.lastActivityAt ? ` · última atividade: ${new Date(student.lastActivityAt).toLocaleDateString("pt-BR")}` : " · sem atividade registrada"}
                    </p>
                    <p className="break-words text-base">
                      {student.turmas.length
                        ? student.turmas.map((item) => `${item.title} (${item.contextLabel})`).join(" · ")
                        : "Sem matrícula registrada"}
                    </p>
                    {(student.paymentOverdue || student.certificatePending) && (
                      <p className="text-base font-bold text-primary">
                        {student.paymentOverdue ? "Pagamento sem confirmação após a carência. " : ""}
                        {student.certificatePending ? "Certificado pendente." : ""}
                      </p>
                    )}
                  </div>
                  <Link href={`/professor/alunos/ficha?key=${encodeURIComponent(student.key)}`} className={primaryButton}>
                    Abrir ficha única
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card} aria-labelledby="exportar">
          <h2 id="exportar" className="text-2xl font-bold">Exportar planilha</h2>
          <p className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">
            A exportação respeita os filtros acima e o seu alcance de turmas.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["alunos", "Alunos"],
              ["presenca", "Presença"],
              ["notas", "Notas"],
              ["turmas", "Turmas"],
            ].map(([dataset, label]) => (
              <div key={dataset} className="space-y-2">
                <p className="text-base font-bold">{label}</p>
                <div className="flex gap-2">
                  {(["csv", "xlsx"] as const).map((format) => {
                    const empty = loading || Boolean(error) || (dataset === "turmas" ? turmas.length === 0 : students.length === 0);
                    return empty ? (
                      <button key={format} type="button" disabled title="Nada para exportar com os filtros atuais" className={`${ghostButton} flex-1 cursor-not-allowed opacity-50`}>
                        <Download size={18} aria-hidden="true" /> {format.toUpperCase()}
                      </button>
                    ) : (
                      <a key={format} href={exportUrl(dataset, format)} className={`${ghostButton} flex-1`}>
                        <Download size={18} aria-hidden="true" /> {format.toUpperCase()}
                      </a>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className={card} aria-labelledby="importar">
          <h2 id="importar" className="text-2xl font-bold">Importar planilha com preview</h2>
          <p className="mt-2 text-base text-muted-foreground dark:text-muted-foreground">
            CSV ou XLSX com cabeçalho. Alunos: nome, email, matricula, telefone. Presença: nome/email, data,
            presenca (presente, falta, atrasado, justificado). Notas: nome/email, avaliacao, nota, nota maxima,
            data, feedback. Nada grava antes do preview e da sua confirmação.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <label className="block text-base font-semibold">
              O que importar
              <select className={`${input} mt-1`} value={importKind} onChange={(event) => { setImportKind(event.target.value as typeof importKind); setPreview(null); }}>
                <option value="alunos">Alunos</option>
                <option value="presenca">Presença</option>
                <option value="notas">Notas</option>
              </select>
            </label>
            <label className="block text-base font-semibold">
              Turma/oferta de destino
              <select className={`${input} mt-1`} value={importTurmaKey} onChange={(event) => { setImportTurmaKey(event.target.value); setPreview(null); }}>
                <option value="">Selecione a turma</option>
                {turmas.map((option) => (
                  <option key={option.key} value={option.key}>{option.label}</option>
                ))}
              </select>
            </label>
            <label className="block text-base font-semibold">
              Arquivo CSV/XLSX
              <input
                className={`${input} mt-1 py-2`}
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void readImportFile(file);
                }}
              />
            </label>
          </div>
          {importFileName && (
            <p className="mt-3 text-base">
              Arquivo: <strong className="break-all">{importFileName}</strong> · {importRows.length} {importRows.length === 1 ? "linha lida" : "linhas lidas"}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={ghostButton} disabled={importBusy || !importRows.length} onClick={() => void runImport(false)}>
              <Upload size={18} aria-hidden="true" /> Ver preview (não grava)
            </button>
            <button type="button" className={primaryButton} disabled={importBusy || !preview} onClick={() => void runImport(true)}>
              Confirmar importação
            </button>
          </div>

          {preview && (
            <div className="mt-5 space-y-3">
              <p className="text-base font-bold">
                Preview: {preview.validCount} {preview.validCount === 1 ? "linha válida" : "linhas válidas"}, {preview.errorCount} {preview.errorCount === 1 ? "erro" : "erros"}. Nada foi gravado ainda.
              </p>
              {preview.errors.length > 0 && (
                <ul className="space-y-1 text-base font-semibold text-primary">
                  {preview.errors.slice(0, 30).map((item) => (
                    <li key={`${item.row}-${item.message}`}>Linha {item.row}: {item.message}</li>
                  ))}
                </ul>
              )}
              <p className="text-base font-semibold text-muted-foreground md:hidden">Deslize a tabela para o lado para ver todas as colunas.</p>
              <div className="max-h-96 overflow-x-auto overflow-y-auto rounded-lg border border-border dark:border-border" tabIndex={0} role="region" aria-label="Pré-visualização da importação, tabela com rolagem">
                <table className="w-full min-w-[36rem] text-left text-base">
                  <thead>
                    <tr className="border-b border-border dark:border-border">
                      <th className="px-3 py-2">Linha</th>
                      <th className="px-3 py-2">Aluno</th>
                      <th className="px-3 py-2">Detalhe</th>
                      <th className="px-3 py-2">Correspondência</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.slice(0, 100).map((row) => (
                      <tr key={row.row} className="border-b border-border dark:border-border">
                        <td className="px-3 py-2">{row.row}</td>
                        <td className="px-3 py-2">{row.name || row.email || "—"}</td>
                        <td className="px-3 py-2">
                          {[row.date, row.attendanceStatus, row.assessmentTitle, row.score].filter(Boolean).join(" · ") || "Cadastro"}
                        </td>
                        <td className="px-3 py-2">
                          {row.matched ? `Encontrado: ${row.matchedName}` : "Novo/não encontrado"}
                          {row.warning ? <span className="block font-semibold text-primary">{row.warning}</span> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
