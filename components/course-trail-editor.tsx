"use client";

/**
 * Editor da trilha aula a aula do professor (Fase 2, 23/12/2026).
 * Sessão = plano de aula + roteiro; material do aluno e do professor
 * aparecem agrupados por fase, com audiência visível. A prévia como
 * aluno busca a projeção real do servidor (`?preview=aluno`), não uma
 * simulação no cliente — o que o professor vê é o payload do aluno.
 */

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Eye, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SESSION_PHASE_LABELS, type SessionPhase } from "@/lib/course-layers";

interface TrailMaterial {
  id: number;
  title: string;
  audience: string;
  kind: string | null;
  phase: SessionPhase | null;
}
interface TrailActivity {
  id: number;
  title: string;
  type: string;
  phase: SessionPhase | null;
  required: boolean;
  graded: boolean;
}
interface TrailSession {
  id: number;
  order: number;
  title: string;
  moduleId: number | null;
  objectiveStudent: string | null;
  objectiveTeacher: string | null;
  content: string | null;
  assessment: string | null;
  planB: string | null;
  durationMinutes: number | null;
  status: string;
  version: number;
  scriptSteps: Array<{ title: string; minutes?: number; instruction?: string; show?: string; variation?: string }>;
  scriptTotalMinutes: number;
  gaps: string[];
  materials: TrailMaterial[];
  activities: TrailActivity[];
}
interface TrailData {
  course: {
    id: number;
    title: string;
    purposeLabel: string | null;
    espAreaLabel: string | null;
    displayModalityLabel: string;
    coursePlanGaps: string[];
  };
  modules: Array<{ id: number; title: string; order: number }>;
  sessions: TrailSession[];
  unassignedMaterials: Array<TrailMaterial & { sessionId: number | null }>;
  unassignedActivities: Array<TrailActivity & { sessionId: number | null }>;
}
interface StudentPreview {
  sessions: Array<{
    id: number;
    order: number;
    title: string;
    objectiveStudent: string | null;
    materials: Array<{ id: number; title: string; phase: SessionPhase | null }>;
    activities: Array<{ id: number; title: string; phase: SessionPhase | null; required: boolean }>;
  }>;
}

const emptyForm = {
  title: "",
  moduleId: "",
  objectiveStudent: "",
  objectiveTeacher: "",
  content: "",
  assessment: "",
  planB: "",
  durationMinutes: "",
  status: "draft",
  scriptText: "",
};

function scriptToText(session: TrailSession): string {
  return session.scriptSteps
    .map((step) => [step.minutes ?? "", step.title, step.instruction ?? ""].join(" | ").replace(/ \| $/, ""))
    .join("\n");
}

function textToScript(text: string) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [first, second, ...rest] = line.split("|").map((part) => part.trim());
      const minutes = Number(first);
      if (second && Number.isFinite(minutes) && first !== "") {
        return { minutes, title: second, ...(rest.join(" | ") ? { instruction: rest.join(" | ") } : {}) };
      }
      return { title: line };
    });
}

export function CourseTrailEditor({ courseId }: { courseId: number }) {
  const [data, setData] = useState<TrailData | null>(null);
  const [preview, setPreview] = useState<StudentPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TrailSession | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/professor/courses/${courseId}/trilha`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível carregar a trilha.");
      setData(payload);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Erro ao carregar a trilha.");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function togglePreview() {
    if (preview) {
      setPreview(null);
      return;
    }
    const response = await fetch(`/api/courses/${courseId}/trilha?preview=aluno`, { cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast.error(payload.error || "Não foi possível abrir a prévia do aluno.");
      return;
    }
    setPreview(payload);
  }

  function startEdit(session: TrailSession) {
    setEditingId(session.id);
    setForm({
      title: session.title,
      moduleId: session.moduleId ? String(session.moduleId) : "",
      objectiveStudent: session.objectiveStudent ?? "",
      objectiveTeacher: session.objectiveTeacher ?? "",
      content: session.content ?? "",
      assessment: session.assessment ?? "",
      planB: session.planB ?? "",
      durationMinutes: session.durationMinutes ? String(session.durationMinutes) : "",
      status: session.status,
      scriptText: scriptToText(session),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form.title.trim()) {
      toast.error("Informe o título da sessão.");
      return;
    }
    const body = {
      title: form.title.trim(),
      moduleId: form.moduleId ? Number(form.moduleId) : null,
      objectiveStudent: form.objectiveStudent.trim() || null,
      objectiveTeacher: form.objectiveTeacher.trim() || null,
      content: form.content.trim() || null,
      assessment: form.assessment.trim() || null,
      planB: form.planB.trim() || null,
      durationMinutes: form.durationMinutes ? Number(form.durationMinutes) : null,
      status: form.status,
      scriptSteps: textToScript(form.scriptText),
    };
    try {
      setSaving(true);
      const response = await fetch(
        editingId
          ? `/api/professor/courses/${courseId}/trilha/${editingId}`
          : `/api/professor/courses/${courseId}/trilha`,
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Não foi possível salvar a sessão.");
      toast.success(editingId ? "Sessão atualizada." : "Sessão criada na trilha.");
      setEditingId(null);
      setForm(emptyForm);
      setPreview(null);
      await load();
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "Erro ao salvar a sessão.");
    } finally {
      setSaving(false);
    }
  }

  async function move(session: TrailSession, direction: -1 | 1) {
    if (!data) return;
    const ids = data.sessions.map((item) => item.id);
    const index = ids.indexOf(session.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    const response = await fetch(`/api/professor/courses/${courseId}/trilha/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: ids }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      toast.error(payload.error || "Não foi possível reordenar a trilha.");
      return;
    }
    await load();
  }

  async function assignMaterial(materialId: number, sessionId: string) {
    const response = await fetch("/api/admin/materials", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: materialId, sessionId: sessionId ? Number(sessionId) : null }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      toast.error(payload.error || "Não foi possível ligar o material à sessão.");
      return;
    }
    toast.success("Material ligado à sessão.");
    await load();
  }

  async function assignActivity(activityId: number, sessionId: string) {
    const response = await fetch("/api/admin/atividades", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: activityId, sessionId: sessionId ? Number(sessionId) : null }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      toast.error(payload.error || "Não foi possível ligar a atividade à sessão.");
      return;
    }
    toast.success("Atividade ligada à sessão.");
    await load();
  }

  if (loading) {
    return (
      <p role="status" className="flex items-center gap-2 text-base text-muted-foreground">
        <Loader2 className="animate-spin" size={18} aria-hidden="true" /> Carregando a trilha…
      </p>
    );
  }
  if (error || !data) {
    return (
      <div className="surface-card p-5">
        <p className="text-base font-bold text-foreground">{error || "Trilha indisponível."}</p>
        <button type="button" onClick={() => void load()} className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-base font-bold">
          Tentar de novo
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="surface-card p-5 sm:p-6" aria-label="Resumo do curso">
        <div className="flex flex-wrap items-center gap-2 text-base">
          {data.course.purposeLabel ? (
            <span className="rounded-lg bg-primary/10 px-3 py-1 font-black text-primary">{data.course.purposeLabel}</span>
          ) : (
            <span className="rounded-lg bg-muted px-3 py-1 font-bold text-muted-foreground">Finalidade ainda não classificada</span>
          )}
          {data.course.espAreaLabel && (
            <span className="rounded-lg bg-muted px-3 py-1 font-bold">{data.course.espAreaLabel}</span>
          )}
          <span className="rounded-lg bg-muted px-3 py-1 font-bold">{data.course.displayModalityLabel}</span>
          <span className="rounded-lg bg-muted px-3 py-1 font-bold">{data.sessions.length} sessão(ões) na trilha</span>
        </div>
        {data.course.coursePlanGaps.length > 0 && (
          <p className="mt-3 text-base leading-6 text-muted-foreground">
            Plano de curso ainda sem: {data.course.coursePlanGaps.join(", ")}. A classificação e o plano são editados em Admin → Cursos.
          </p>
        )}
        <button
          type="button"
          onClick={() => void togglePreview()}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg border-2 border-[#0B1F3A] px-4 text-base font-black text-[#0B1F3A] dark:border-[#9DB8DD] dark:text-[#9DB8DD]"
        >
          <Eye size={17} aria-hidden="true" /> {preview ? "Fechar prévia como aluno" : "Prévia como aluno"}
        </button>
        {preview && (
          <div className="mt-4 rounded-lg border border-border p-4" aria-label="Prévia como aluno">
            <h2 className="text-lg font-black">O que o aluno vê</h2>
            {preview.sessions.length === 0 ? (
              <p className="mt-2 text-base text-muted-foreground">
                Nenhuma sessão pronta ainda. Sessão em rascunho, roteiro e material do professor não aparecem para o aluno.
              </p>
            ) : (
              <ol className="mt-3 space-y-3">
                {preview.sessions.map((session) => (
                  <li key={session.id} className="rounded-lg bg-muted/60 p-4">
                    <p className="text-base font-black">{session.order}. {session.title}</p>
                    {session.objectiveStudent && <p className="mt-1 text-base">Ao final, você consegue: {session.objectiveStudent}</p>}
                    <p className="mt-1 text-base text-muted-foreground">
                      {session.materials.length} material(is) do aluno · {session.activities.length} atividade(s)
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </section>

      <form onSubmit={save} className="surface-card grid gap-4 p-5 sm:grid-cols-2 sm:p-6" aria-label={editingId ? "Editar sessão" : "Nova sessão"}>
        <h2 className="text-lg font-black sm:col-span-2">{editingId ? "Editar sessão" : "Nova sessão da trilha"}</h2>
        <label className="text-base font-bold">
          Título da sessão
          <input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="field-control mt-1 w-full text-base" placeholder="Ex.: Apresentar-se no trabalho" />
        </label>
        <label className="text-base font-bold">
          Módulo
          <select value={form.moduleId} onChange={(event) => setForm({ ...form, moduleId: event.target.value })} className="field-control mt-1 w-full text-base">
            <option value="">Sem módulo</option>
            {data.modules.map((module) => (
              <option key={module.id} value={module.id}>{module.title}</option>
            ))}
          </select>
        </label>
        <label className="text-base font-bold sm:col-span-2">
          Objetivo do aluno (ele vê)
          <textarea value={form.objectiveStudent} onChange={(event) => setForm({ ...form, objectiveStudent: event.target.value })} className="field-control mt-1 w-full text-base" rows={2} placeholder="Ao final, você consegue…" />
        </label>
        <label className="text-base font-bold sm:col-span-2">
          Objetivo do professor (só professor)
          <textarea value={form.objectiveTeacher} onChange={(event) => setForm({ ...form, objectiveTeacher: event.target.value })} className="field-control mt-1 w-full text-base" rows={2} />
        </label>
        <label className="text-base font-bold">
          Conteúdo da sessão
          <textarea value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} className="field-control mt-1 w-full text-base" rows={3} />
        </label>
        <label className="text-base font-bold">
          Avaliação da sessão
          <textarea value={form.assessment} onChange={(event) => setForm({ ...form, assessment: event.target.value })} className="field-control mt-1 w-full text-base" rows={3} />
        </label>
        <label className="text-base font-bold sm:col-span-2">
          Roteiro passo a passo (só professor) — um passo por linha: minutos | título | instrução
          <textarea value={form.scriptText} onChange={(event) => setForm({ ...form, scriptText: event.target.value })} className="field-control mt-1 w-full text-base" rows={5} placeholder={"5 | Aquecimento | Perguntar sobre a semana\n15 | Prática guiada | Diálogo em duplas"} />
        </label>
        <label className="text-base font-bold">
          Plano B (só professor)
          <textarea value={form.planB} onChange={(event) => setForm({ ...form, planB: event.target.value })} className="field-control mt-1 w-full text-base" rows={2} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-base font-bold">
            Duração (minutos)
            <input type="number" min="1" max="1440" value={form.durationMinutes} onChange={(event) => setForm({ ...form, durationMinutes: event.target.value })} className="field-control mt-1 w-full text-base" />
          </label>
          <label className="text-base font-bold">
            Estado
            <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })} className="field-control mt-1 w-full text-base">
              <option value="draft">Rascunho (aluno não vê)</option>
              <option value="ready">Pronta (aluno vê)</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#B5121B] px-5 text-base font-black text-white disabled:opacity-60">
            {saving ? <Loader2 className="animate-spin" size={17} aria-hidden="true" /> : editingId ? <Save size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
            {editingId ? "Salvar sessão" : "Criar sessão"}
          </button>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="inline-flex min-h-11 items-center rounded-lg border border-border px-5 text-base font-bold">
              Cancelar edição
            </button>
          )}
        </div>
      </form>

      <section className="space-y-4" aria-label="Sessões da trilha">
        {data.sessions.length === 0 && (
          <p className="surface-card p-5 text-base text-muted-foreground">
            Trilha vazia. Crie a primeira sessão acima — o molde nasce sem conteúdo inventado; objetivo, roteiro e materiais são seus.
          </p>
        )}
        {data.sessions.map((session, index) => (
          <article key={session.id} className="surface-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="break-words text-lg font-black">{session.order}. {session.title}</h3>
                <p className="mt-1 text-base text-muted-foreground">
                  {session.status === "ready" ? "Pronta — aluno vê" : "Rascunho — aluno não vê"}
                  {session.durationMinutes ? ` · ${session.durationMinutes} min` : ""}
                  {session.scriptTotalMinutes ? ` · roteiro ${session.scriptTotalMinutes} min` : ""}
                  {` · versão ${session.version}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" aria-label={`Subir ${session.title}`} disabled={index === 0} onClick={() => void move(session, -1)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border disabled:opacity-40">
                  <ArrowUp size={17} aria-hidden="true" />
                </button>
                <button type="button" aria-label={`Descer ${session.title}`} disabled={index === data.sessions.length - 1} onClick={() => void move(session, 1)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border disabled:opacity-40">
                  <ArrowDown size={17} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => startEdit(session)} className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-base font-bold">
                  Editar
                </button>
                <button type="button" onClick={() => setDeleteTarget(session)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-border px-4 text-base font-bold text-primary">
                  <Trash2 size={16} aria-hidden="true" /> Excluir
                </button>
              </div>
            </div>
            {session.objectiveStudent && <p className="mt-3 text-base"><strong>Objetivo do aluno:</strong> {session.objectiveStudent}</p>}
            {session.gaps.length > 0 && (
              <p className="mt-2 text-base text-muted-foreground">Ainda falta: {session.gaps.join(", ")}.</p>
            )}
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <h4 className="text-base font-black">Materiais da sessão</h4>
                {session.materials.length === 0 ? (
                  <p className="mt-1 text-base text-muted-foreground">Nenhum material ligado.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {session.materials.map((material) => (
                      <li key={material.id} className="flex flex-wrap items-center gap-2 text-base">
                        <span className={`rounded-lg px-2 py-0.5 font-black ${material.audience === "professor" ? "bg-[#0B1F3A] text-white" : "bg-primary/10 text-primary"}`}>
                          {material.audience === "professor" ? "Professor" : "Aluno"}
                        </span>
                        <span className="min-w-0 break-words">{material.title}</span>
                        {material.phase && <span className="text-muted-foreground">· {SESSION_PHASE_LABELS[material.phase]}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h4 className="text-base font-black">Atividades da sessão</h4>
                {session.activities.length === 0 ? (
                  <p className="mt-1 text-base text-muted-foreground">Nenhuma atividade ligada.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {session.activities.map((activity) => (
                      <li key={activity.id} className="text-base">
                        <span className="break-words font-bold">{activity.title}</span>{" "}
                        <span className="text-muted-foreground">
                          {activity.phase ? `${SESSION_PHASE_LABELS[activity.phase]} · ` : ""}
                          {activity.required ? "obrigatória" : "opcional"}
                          {activity.graded ? " · vale nota" : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>

      {(data.unassignedMaterials.length > 0 || data.unassignedActivities.length > 0) && (
        <section className="surface-card space-y-5 p-5 sm:p-6" aria-label="Itens sem sessão">
          <h2 className="text-lg font-black">Sem sessão na trilha</h2>
          {data.unassignedMaterials.map((material) => (
            <div key={material.id} className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 break-words text-base">
                <strong>Material:</strong> {material.title}
              </p>
              <label className="text-base font-bold">
                Ligar à sessão
                <select
                  defaultValue=""
                  onChange={(event) => void assignMaterial(material.id, event.target.value)}
                  className="field-control ml-2 min-h-11 text-base"
                >
                  <option value="">Escolher…</option>
                  {data.sessions.map((session) => (
                    <option key={session.id} value={session.id}>{session.order}. {session.title}</option>
                  ))}
                </select>
              </label>
            </div>
          ))}
          {data.unassignedActivities.map((activity) => (
            <div key={activity.id} className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 break-words text-base">
                <strong>Atividade:</strong> {activity.title}
              </p>
              <label className="text-base font-bold">
                Ligar à sessão
                <select
                  defaultValue=""
                  onChange={(event) => void assignActivity(activity.id, event.target.value)}
                  className="field-control ml-2 min-h-11 text-base"
                >
                  <option value="">Escolher…</option>
                  {data.sessions.map((session) => (
                    <option key={session.id} value={session.id}>{session.order}. {session.title}</option>
                  ))}
                </select>
              </label>
            </div>
          ))}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir sessão da trilha?"
        description={deleteTarget ? `“${deleteTarget.title}” sai da trilha. Materiais e atividades ligados não são apagados.` : ""}
        confirmLabel="Excluir sessão"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const response = await fetch(`/api/professor/courses/${courseId}/trilha/${deleteTarget.id}`, { method: "DELETE" });
          setDeleteTarget(null);
          if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            toast.error(payload.error || "Não foi possível excluir a sessão.");
            return;
          }
          toast.success("Sessão excluída da trilha.");
          await load();
        }}
      />
    </div>
  );
}
