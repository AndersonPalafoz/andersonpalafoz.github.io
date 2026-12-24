"use client";

import { useEffect, useState } from "react";
import { ClipboardCheck, Lightbulb, Mic2, BookOpenCheck } from "lucide-react";
import {
  ESA_STAGE_INFO,
  esaChecklist,
  evaluateEvidence,
  groupByEsaStage,
  parseEvidenceConfig,
  type EsaActivityLike,
  type EsaStage,
} from "@/lib/esa";

const STAGE_ICON: Record<EsaStage, typeof Lightbulb> = {
  engage: Lightbulb,
  study: BookOpenCheck,
  activate: Mic2,
};

type Activity = EsaActivityLike & { id: number; title: string };

/**
 * Mapa ESA da aula: etapas nomeadas em ordem, atividades por etapa,
 * reflexão final curta (guardada no aparelho e reaproveitável na anotação)
 * e evidência configurável. Por padrão evidência é opcional e não trava
 * conclusão nem certificado; lacuna de etapa só aparece para professor.
 */
export function EsaLessonMap({
  lessonId,
  activities,
  reflectionPrompt,
  evidenceConfig,
  evidenceProvided,
  teacherView = false,
}: {
  lessonId: number;
  activities: Activity[];
  reflectionPrompt?: string | null;
  evidenceConfig?: unknown;
  evidenceProvided?: Partial<Record<"reflection" | "speaking" | "writing" | "listening" | "quiz", boolean>>;
  teacherView?: boolean;
}) {
  const storageKey = `esa-reflection-${lessonId}`;
  const [reflection, setReflection] = useState("");
  useEffect(() => {
    // Reflexão guardada no aparelho só existe no cliente, após montar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReflection(window.localStorage.getItem(storageKey) ?? "");
  }, [storageKey]);

  const groups = groupByEsaStage(activities);
  const checklist = esaChecklist(activities);
  const config = parseEvidenceConfig(evidenceConfig);
  const evidence = evaluateEvidence(config, {
    ...evidenceProvided,
    reflection: Boolean(reflection.trim()) || Boolean(evidenceProvided?.reflection),
  });

  return (
    <section aria-labelledby="esa-map-title" className="space-y-4 rounded-lg border border-primary/15 bg-primary/5 p-5 dark:border-primary/30 dark:bg-brand-950/20">
      {activities.length > 0 ? (
      <>
      <div>
        <h2 id="esa-map-title" className="text-lg font-black text-foreground">Como esta aula funciona (ESA)</h2>
        <p className="mt-1 text-base text-muted-foreground">
          Engage aquece, Study estuda em contexto e Activate usa o inglês de verdade.
        </p>
      </div>
      <ol className="grid gap-3 md:grid-cols-3">
        {groups.map(({ stage, activities: stageActivities }) => {
          const Icon = STAGE_ICON[stage];
          const info = ESA_STAGE_INFO[stage];
          return (
            <li key={stage} className="rounded-xl bg-card/80 p-4 dark:bg-background/60">
              <p className="flex items-center gap-2 text-base font-black text-primary dark:text-brand-200">
                <Icon size={18} aria-hidden /> {info.label}
              </p>
              <p className="mt-1 text-base leading-6 text-muted-foreground">{info.description}</p>
              {stageActivities.length > 0 ? (
                <ul className="mt-2 space-y-1 text-base font-semibold text-foreground">
                  {stageActivities.map((activity) => (
                    <li key={activity.id}>{activity.title}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-base text-muted-foreground">Nenhuma atividade nesta etapa.</p>
              )}
            </li>
          );
        })}
      </ol>
      </>
      ) : (
        <h2 id="esa-map-title" className="text-lg font-black text-foreground">Reflexão da aula</h2>
      )}
      {teacherView && !checklist.complete && (
        <p role="status" className="rounded-lg border border-warn-300 bg-warn-50 p-4 text-base font-semibold text-warn-950 dark:border-warn-800 dark:bg-warn-950/35 dark:text-warn-100">
          Checklist do professor: falta etapa {checklist.missing.map((stage) => ESA_STAGE_INFO[stage].short).join(", ")}
          {checklist.undeclaredCount > 0 ? ` e ${checklist.undeclaredCount} atividade(s) sem esaStage declarado` : ""}.
          É um aviso de montagem — não trava o aluno.
        </p>
      )}
      <div className="space-y-2">
        <label htmlFor={`esa-reflection-${lessonId}`} className="block text-base font-bold text-foreground">
          Reflexão final {config.required && config.kinds.includes("reflection") ? "(evidência pedida)" : "(opcional)"}
        </label>
        <p className="text-base text-muted-foreground">
          {reflectionPrompt?.trim() || "O que você já consegue fazer em inglês depois desta aula?"}
        </p>
        <textarea
          id={`esa-reflection-${lessonId}`}
          value={reflection}
          onChange={(event) => {
            setReflection(event.target.value);
            try { window.localStorage.setItem(storageKey, event.target.value); } catch { /* segue sem guardar */ }
          }}
          rows={3}
          className="min-h-24 w-full rounded-lg border border-border bg-background p-4 text-base leading-7 text-foreground outline-none focus:border-primary"
          placeholder="Escreva em português ou inglês, como preferir."
        />
      </div>
      <p className="flex items-start gap-2 text-base text-muted-foreground">
        <ClipboardCheck size={18} className="mt-0.5 shrink-0" aria-hidden />
        {config.required
          ? evidence.canComplete
            ? "Evidência mínima desta aula registrada."
            : `Para concluir, ainda falta evidência: ${evidence.missing.join(", ")}.`
          : "Evidência nesta aula é opcional: concluir não depende dela."}
      </p>
    </section>
  );
}
