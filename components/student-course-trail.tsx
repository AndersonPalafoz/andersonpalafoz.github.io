"use client";

/**
 * Trilha do aluno (Fase 2): consome só a projeção sanitizada do servidor.
 * Sessão em rascunho, roteiro e material do professor não chegam aqui.
 * Material baixável não traz URL crua (M4): o botão chama a rota de
 * download (POST), que confere acesso e devolve o caminho assinado.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, Loader2 } from "lucide-react";
import { SESSION_PHASE_LABELS, type SessionPhase } from "@/lib/course-layers";

interface StudentTrail {
  course: {
    id: number;
    title: string;
    level: string;
    purposeLabel: string | null;
    espAreaLabel: string | null;
    targetOutcome: string | null;
    displayModalityLabel: string;
    planSummary: {
      summary: string | null;
      generalObjectives: string[];
      expectedOutcome: string | null;
    } | null;
  };
  source?: "sessions" | "lessons" | "empty";
  sessions: Array<{
    id: number;
    order: number;
    title: string;
    moduleTitle: string | null;
    objectiveStudent: string | null;
    durationMinutes: number | null;
    materials: Array<{
      id: number;
      title: string;
      description: string | null;
      phase: SessionPhase | null;
      downloadable: boolean;
      downloadPath: string | null;
      altText: string | null;
    }>;
    activities: Array<{
      id: number;
      title: string;
      description: string | null;
      type: string;
      phase: SessionPhase | null;
      required: boolean;
      graded: boolean;
      dueDate: string | null;
    }>;
  }>;
}

export function StudentCourseTrail({ courseId }: { courseId: number }) {
  const [data, setData] = useState<StudentTrail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleDownload = async (materialId: number, downloadPath: string) => {
    setDownloadingId(materialId);
    setDownloadError(null);
    try {
      const response = await fetch(downloadPath, { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.fileUrl) {
        throw new Error(payload.error || "Arquivo ainda não disponível para este material.");
      }
      window.open(payload.fileUrl, "_blank", "noopener,noreferrer");
    } catch (downloadFetchError: unknown) {
      setDownloadError(
        downloadFetchError instanceof Error
          ? downloadFetchError.message
          : "Erro ao verificar autorização de download.",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/courses/${courseId}/trilha`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || "Não foi possível carregar a trilha.");
        if (!cancelled) setData(payload);
      })
      .catch((fetchError: unknown) => {
        if (!cancelled) {
          setError(fetchError instanceof Error ? fetchError.message : "Erro ao carregar a trilha.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  if (loading) {
    return (
      <p role="status" className="flex items-center gap-2 text-base text-muted-foreground">
        <Loader2 className="animate-spin" size={18} aria-hidden="true" /> Carregando sua trilha…
      </p>
    );
  }
  if (error || !data) {
    return (
      <div className="surface-card p-5">
        <p className="text-base font-bold">{error || "Trilha indisponível."}</p>
        <Link href="/dashboard/cursos" className="mt-3 inline-flex min-h-11 items-center text-base font-bold text-primary hover:underline">
          Voltar aos meus cursos
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="surface-card p-5 sm:p-6" aria-label="Resumo do curso">
        <div className="flex flex-wrap gap-2 text-base">
          {data.course.purposeLabel && (
            <span className="rounded-lg bg-primary/10 px-3 py-1 font-black text-primary">{data.course.purposeLabel}</span>
          )}
          {data.course.espAreaLabel && (
            <span className="rounded-lg bg-muted px-3 py-1 font-bold">{data.course.espAreaLabel}</span>
          )}
          <span className="rounded-lg bg-muted px-3 py-1 font-bold">{data.course.displayModalityLabel}</span>
          <span className="rounded-lg bg-muted px-3 py-1 font-bold">Nível {data.course.level}</span>
        </div>
        {(data.course.targetOutcome || data.course.planSummary?.expectedOutcome) && (
          <p className="mt-3 text-base leading-6">
            <strong>Resultado esperado:</strong>{" "}
            {data.course.targetOutcome || data.course.planSummary?.expectedOutcome}
          </p>
        )}
        {data.course.planSummary?.summary && (
          <p className="mt-2 text-base leading-6 text-muted-foreground">{data.course.planSummary.summary}</p>
        )}
        {data.course.planSummary && data.course.planSummary.generalObjectives.length > 0 && (
          <ul className="mt-3 space-y-1">
            {data.course.planSummary.generalObjectives.map((objective) => (
              <li key={objective} className="flex items-start gap-2 text-base">
                <CheckCircle2 className="mt-0.5 shrink-0 text-primary" size={17} aria-hidden="true" />
                <span>{objective}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data.sessions.length === 0 ? (
        <p className="surface-card p-5 text-base text-muted-foreground">
          A trilha aula a aula deste curso ainda está sendo preparada pelo professor. Suas aulas e
          atividades atuais continuam nos lugares de sempre.
        </p>
      ) : (
        <ol className="space-y-4" aria-label="Sessões do curso">
          {data.sessions.map((session) => (
            <li key={session.id} className="surface-card p-5 sm:p-6">
              {session.moduleTitle && (
                <p className="text-base font-bold uppercase tracking-wide text-muted-foreground">{session.moduleTitle}</p>
              )}
              <h2 className="break-words text-lg font-black">
                {data.source === "lessons" ? "Aula" : "Sessão"} {session.order} · {session.title}
              </h2>
              {session.objectiveStudent && (
                <p className="mt-2 text-base leading-6">
                  <strong>Ao final, você consegue:</strong> {session.objectiveStudent}
                </p>
              )}
              {session.durationMinutes && (
                <p className="mt-1 text-base text-muted-foreground">Duração prevista: {session.durationMinutes} minutos</p>
              )}
              {session.materials.length > 0 && (
                <div className="mt-4">
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <BookOpen size={17} className="text-primary" aria-hidden="true" /> {data.source === "lessons" ? "Materiais desta aula" : "Materiais desta sessão"}
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {session.materials.map((material) => (
                      <li key={material.id} className="text-base">
                        {material.downloadable && material.downloadPath ? (
                          <button
                            type="button"
                            aria-busy={downloadingId === material.id}
                            disabled={downloadingId === material.id}
                            onClick={() => handleDownload(material.id, material.downloadPath!)}
                            className="inline-flex min-h-11 items-center text-left font-bold text-primary hover:underline disabled:opacity-60"
                          >
                            {material.title}
                            <span className="sr-only"> (abre em nova aba)</span>
                          </button>
                        ) : (
                          <span className="font-bold">{material.title}</span>
                        )}
                        {material.phase && (
                          <span className="text-muted-foreground"> · {SESSION_PHASE_LABELS[material.phase]}</span>
                        )}
                        {material.description && (
                          <span className="block text-muted-foreground">{material.description}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                  {downloadError && (
                    <p role="alert" className="mt-2 text-base font-semibold text-primary">
                      {downloadError}
                    </p>
                  )}
                </div>
              )}
              {session.activities.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-base font-black">{data.source === "lessons" ? "Atividades desta aula" : "Atividades desta sessão"}</h3>
                  <ul className="mt-2 space-y-2">
                    {session.activities.map((activity) => (
                      <li key={activity.id} className="text-base">
                        <Link href="/dashboard/atividades" className="inline-flex min-h-11 items-center font-bold text-primary hover:underline">
                          {activity.title}
                        </Link>
                        <span className="text-muted-foreground">
                          {activity.phase ? ` · ${SESSION_PHASE_LABELS[activity.phase]}` : ""}
                          {activity.required ? " · obrigatória" : " · opcional"}
                          {activity.graded ? " · vale nota" : ""}
                          {activity.dueDate
                            ? ` · prazo ${new Date(activity.dueDate).toLocaleDateString("pt-BR")}`
                            : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
