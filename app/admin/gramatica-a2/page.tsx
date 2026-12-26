"use client";

/**
 * Página admin (superadmin) da Gramática Prática A2 — 25/12/2026.
 *
 * Motivo: a rota /api/admin/gramatica-a2 existia, mas sem interface o
 * executor de navegador não conseguia enviar os 60 arquivos (só recebia
 * o ZIP). Aqui o ZIP é aberto no navegador (JSZip), o manifest.csv manda
 * na ordem e cada arquivo sobe individualmente para a rota, que confere
 * bytes+sha256 contra o registro fechado antes de gravar no bucket
 * PRIVADO course-media. Gabarito nunca ganha link público: ele só sobe
 * para gramatica-a2/gabaritos/ dentro do bucket privado.
 *
 * Fluxo seguro, parando no primeiro erro:
 * 1) conferir estado (GET) → 2) enviar ZIP 1–60 → 3) conferir 60/60 →
 * 4) dry-run do apply → 5) aplicar (criando a aula faltante só com
 * confirmação explícita na tela).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import { Loader2, RefreshCw, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/hooks/useAuth";
import { SuperadminOnlyNotice } from "@/components/superadmin-only-notice";

interface PlanState {
  ok: boolean;
  dryRun?: boolean;
  course?: { id: number; title: string; level: string };
  lessonsInDb?: number;
  lessonsInCatalog?: number;
  media?: { expected: number; present: number; missing: string[]; error: string | null };
  preservation?: { enrollments: number; lessonProgressRows: number };
  backupHash?: string;
  backup?: unknown;
  lessons?: Array<{
    order: number;
    dbLessonId: number | null;
    dbTitle?: string | null;
    classification?: string;
    action: string;
    activitiesToInsert: number;
    materialsToInsert: number;
  }>;
  summary?: Record<string, number>;
  error?: string;
}

interface ManifestRow {
  ordem: number;
  objectPath: string;
}

function parseManifest(csv: string): ManifestRow[] {
  const lines = csv.trim().split(/\r?\n/);
  const header = lines[0].split(",");
  const ordemIdx = header.indexOf("ordem");
  const pathIdx = header.indexOf("objectPath");
  if (ordemIdx < 0 || pathIdx < 0) throw new Error("manifest.csv sem colunas ordem/objectPath.");
  const rows = lines.slice(1).filter(Boolean).map((line) => {
    const cols = line.split(",");
    return { ordem: Number(cols[ordemIdx]), objectPath: cols[pathIdx]?.trim() ?? "" };
  });
  rows.sort((a, b) => a.ordem - b.ordem);
  if (rows.length !== 60 || rows.some((r, i) => r.ordem !== i + 1 || !r.objectPath)) {
    throw new Error(`Manifesto inválido: esperava 60 itens na ordem 1–60, achei ${rows.length}.`);
  }
  return rows;
}

export default function AdminGramaticaA2Page() {
  const { user, isLoading: authLoading, isSuperadmin } = useAuth();
  const [state, setState] = useState<PlanState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [dryRunBackupHash, setDryRunBackupHash] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const say = useCallback((line: string) => {
    setLog((prev) => [...prev.slice(-199), line]);
  }, []);

  const loadState = useCallback(async (): Promise<PlanState | null> => {
    const response = await fetch("/api/admin/gramatica-a2", { cache: "no-store" });
    const data = (await response.json().catch(() => ({}))) as PlanState;
    if (!response.ok || !data.ok) {
      say(`Erro ao conferir estado (${response.status}): ${data.error ?? "sem detalhe"}`);
      return null;
    }
    setState(data);
    say(
      `Estado: curso ${data.course?.id} “${data.course?.title}”, aulas ${data.lessonsInDb}/${data.lessonsInCatalog}, mídia ${data.media?.present}/${data.media?.expected}${data.media?.error ? `, erro de mídia: ${data.media.error}` : ""}.`,
    );
    return data;
  }, [say]);

  useEffect(() => {
    if (authLoading || !user || !isSuperadmin) return;
    let cancelled = false;
    fetch("/api/admin/gramatica-a2", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json().catch(() => ({}))) as PlanState;
        if (cancelled) return;
        if (!response.ok || !data.ok) {
          say(`Erro ao conferir estado (${response.status}): ${data.error ?? "sem detalhe"}`);
          return;
        }
        setState(data);
        say(
          `Estado: curso ${data.course?.id} “${data.course?.title}”, aulas ${data.lessonsInDb}/${data.lessonsInCatalog}, mídia ${data.media?.present}/${data.media?.expected}${data.media?.error ? `, erro de mídia: ${data.media.error}` : ""}.`,
        );
      })
      .catch(() => {
        if (!cancelled) say("Erro de rede ao conferir estado.");
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, isSuperadmin, say]);

  async function uploadZip(file: File) {
    setBusy("upload");
    try {
      const zip = await JSZip.loadAsync(file);
      const manifestEntry = zip.file("manifest.csv");
      if (!manifestEntry) throw new Error("ZIP sem manifest.csv na raiz.");
      const rows = parseManifest(await manifestEntry.async("string"));
      say(`ZIP aberto: ${rows.length} itens no manifesto. Enviando na ordem, parando no primeiro erro…`);
      let sent = 0;
      for (const row of rows) {
        const entry = zip.file(row.objectPath);
        if (!entry) throw new Error(`Item ${row.ordem} ausente no ZIP: ${row.objectPath}`);
        const blob = await entry.async("blob");
        const form = new FormData();
        form.set("action", "upload-media");
        form.set("objectPath", row.objectPath);
        form.set("file", blob, row.objectPath.split("/").pop() ?? "arquivo");
        const response = await fetch("/api/admin/gramatica-a2", { method: "POST", body: form });
        const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!response.ok || !data.ok) {
          throw new Error(
            `Parou no item ${row.ordem} (${row.objectPath}), status ${response.status}: ${data.error ?? "sem detalhe"}. Enviados antes da parada: ${sent}.`,
          );
        }
        sent += 1;
        if (sent % 10 === 0 || sent === rows.length) say(`Enviados ${sent}/${rows.length}…`);
      }
      say(`Upload completo: ${sent}/${rows.length}. Conferindo o bucket…`);
      const after = await loadState();
      if (after?.media && after.media.present !== after.media.expected) {
        say(`Atenção: bucket mostra ${after.media.present}/${after.media.expected}. Não aplicar ainda.`);
      }
    } catch (error) {
      say(error instanceof Error ? error.message : "Erro no upload do ZIP.");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function apply(dryRun: boolean) {
    setBusy(dryRun ? "dry-run" : "apply");
    try {
      const response = await fetch("/api/admin/gramatica-a2", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "apply",
          dryRun,
          createMissingLessons: confirmCreate,
          completeExistingLessons: confirmComplete,
          backupHash: dryRun ? undefined : (dryRunBackupHash ?? undefined),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as PlanState;
      if (!response.ok || !data.ok) {
        say(`${dryRun ? "Dry-run" : "Aplicar"} recusado (${response.status}): ${data.error ?? "sem detalhe"}`);
        if (data.media) setState((prev) => ({ ...(prev ?? { ok: false }), ...data }));
        return;
      }
      setState(data);
      if (dryRun) {
        setDryRunBackupHash(data.backupHash ?? null);
        const shallow = data.lessons?.filter((l) => l.classification === "shallow").length ?? 0;
        say(
          `Dry-run registrado: ${shallow} aula(s) rasa(s) para completar, matrículas ${data.preservation?.enrollments ?? "?"}, progresso ${data.preservation?.lessonProgressRows ?? "?"} linha(s) — completar preserva os dois. Baixe o backup antes de aplicar.`,
        );
        const acts = data.lessons?.reduce((sum, l) => sum + l.activitiesToInsert, 0) ?? 0;
        const mats = data.lessons?.reduce((sum, l) => sum + l.materialsToInsert, 0) ?? 0;
        say(
          `Dry-run: mídia ${data.media?.present}/${data.media?.expected}, aulas ${data.lessonsInDb}/${data.lessonsInCatalog}, atividades a inserir ${acts}, materiais a inserir ${mats}. Nada foi alterado.`,
        );
      } else {
        say(`Aplicado: ${JSON.stringify(data.summary ?? {})}. Conferindo estado final…`);
        await loadState();
      }
    } catch (error) {
      say(error instanceof Error ? error.message : "Erro ao aplicar.");
    } finally {
      setBusy(null);
    }
  }

  if (!authLoading && (!user || !isSuperadmin)) {
    return <SuperadminOnlyNotice area="Gramática A2" />;
  }

  const media = state?.media;
  const missingLessons = (state?.lessonsInCatalog ?? 0) - (state?.lessonsInDb ?? 0);
  const mediaComplete = Boolean(media && media.present === media.expected && !media.error);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 text-base">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <ShieldCheck aria-hidden="true" /> Gramática Prática A2 — mídia e aplicação
      </h1>
      <p className="mt-3">
        Área só do superadmin. Envie o ZIP com <code>manifest.csv</code> e os 60 arquivos nos
        caminhos exatos. Cada arquivo é conferido por tamanho e sha256 no servidor e gravado no
        bucket privado; gabarito não ganha link público.
      </p>

      <section aria-label="Estado atual" className="mt-6 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">Estado</h2>
        {state ? (
          <ul className="mt-2 list-disc pl-6">
            <li>
              Curso: {state.course?.title} (id {state.course?.id})
            </li>
            <li>
              Aulas no banco: {state.lessonsInDb} de {state.lessonsInCatalog} do catálogo
            </li>
            <li>
              Mídia no bucket privado: {media?.present}/{media?.expected}
              {media?.error ? ` — erro: ${media.error}` : ""}
            </li>
          </ul>
        ) : (
          <p className="mt-2">Carregando estado…</p>
        )}
        <Button
          type="button"
          className="mt-4 min-h-11"
          disabled={busy !== null}
          onClick={() => void loadState()}
        >
          <RefreshCw aria-hidden="true" /> Conferir estado
        </Button>
      </section>

      <section aria-label="Enviar ZIP" className="mt-6 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">1. Enviar o ZIP dos 60 arquivos</h2>
        <p className="mt-2">
          O envio segue a ordem 1–60 do manifesto e para no primeiro erro, sem aplicar nada no
          banco do curso.
        </p>
        <label className="mt-4 block font-semibold" htmlFor="gramatica-a2-zip">
          Arquivo ZIP da Gramática A2
        </label>
        <input
          ref={fileRef}
          id="gramatica-a2-zip"
          type="file"
          accept=".zip,application/zip"
          className="mt-2 block min-h-11 w-full text-base"
          disabled={busy !== null}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void uploadZip(file);
          }}
        />
        {busy === "upload" ? (
          <p role="status" className="mt-2 flex items-center gap-2">
            <Loader2 className="animate-spin" aria-hidden="true" /> Enviando…
          </p>
        ) : null}
      </section>

      <section aria-label="Aplicar no curso" className="mt-6 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">2. Conferir plano e aplicar</h2>
        <p className="mt-2">
          Aplicar só libera com mídia completa ({media?.expected ?? 60}/{media?.expected ?? 60}).
          Preenche aula vazia sem mudar preço, matrícula ou progresso. Completar aula rasa
          existente atualiza a mesma aula (título vira o do catálogo) e só libera depois do
          dry-run com backup baixado.
        </p>
        {state?.lessons ? (
          <ul className="mt-3 list-disc pl-6">
            {state.lessons.map((l) => (
              <li key={l.order}>
                Aula {l.order}
                {l.dbTitle ? ` — ${l.dbTitle}` : ""}: {l.action} ({l.activitiesToInsert}{" "}
                atividades, {l.materialsToInsert} materiais a inserir)
              </li>
            ))}
          </ul>
        ) : null}
        {state?.preservation ? (
          <p className="mt-2">
            Preservação: {state.preservation.enrollments} matrícula(s),{" "}
            {state.preservation.lessonProgressRows} linha(s) de progresso — completar não apaga
            nem recria aula.
          </p>
        ) : null}
        {missingLessons > 0 ? (
          <label className="mt-4 flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="h-6 w-6"
              checked={confirmCreate}
              onChange={(event) => setConfirmCreate(event.target.checked)}
            />
            Criar a(s) {missingLessons} aula(s) faltante(s) do catálogo ao aplicar
          </label>
        ) : null}
        <label className="mt-4 flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="h-6 w-6"
            checked={confirmComplete}
            onChange={(event) => setConfirmComplete(event.target.checked)}
          />
          Completar as aulas rasas existentes com o pacote novo (mesma aula, sem apagar
          progresso/matrícula)
        </label>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            type="button"
            className="min-h-11"
            disabled={busy !== null || !state?.backup}
            onClick={() => {
              const blob = new Blob([JSON.stringify(state?.backup, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "backup-gramatica-a2-antes-de-completar.json";
              a.click();
              URL.revokeObjectURL(url);
              say("Backup das aulas atuais baixado. Guarde o arquivo antes de aplicar.");
            }}
          >
            Baixar backup das aulas atuais
          </Button>
          <Button
            type="button"
            className="min-h-11"
            disabled={busy !== null}
            onClick={() => void apply(true)}
          >
            Dry-run (só plano)
          </Button>
          <Button
            type="button"
            className="min-h-11"
            disabled={
              busy !== null ||
              !mediaComplete ||
              (missingLessons > 0 && !confirmCreate) ||
              (confirmComplete && !dryRunBackupHash)
            }
            onClick={() => void apply(false)}
          >
            <Upload aria-hidden="true" /> Aplicar no curso
          </Button>
        </div>
        {!mediaComplete ? (
          <p className="mt-2">Aplicar bloqueado até a mídia estar completa e sem erro.</p>
        ) : null}
        {confirmComplete && !dryRunBackupHash ? (
          <p className="mt-2">
            Completar bloqueado até rodar o dry-run e baixar o backup das aulas atuais.
          </p>
        ) : null}
      </section>

      <section aria-label="Registro" className="mt-6 rounded-lg border p-4">
        <h2 className="text-lg font-semibold">Registro</h2>
        {log.length === 0 ? (
          <p className="mt-2">Nada ainda.</p>
        ) : (
          <ol className="mt-2 list-decimal space-y-1 pl-6" aria-live="polite">
            {log.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
