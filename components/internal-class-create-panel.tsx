"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, Info, Loader2, X } from "lucide-react";
import { ExcusedPolicySelect } from "@/components/excused-policy-select";
import type { ExcusedAttendancePolicy } from "@/lib/attendance-rule";

type CourseOption = { id: number; title: string; level: string };

type FormValues = {
  courseId: string;
  courseMode: "existing" | "new";
  newCourseTitle: string;
  newCourseLevel: string;
  newCourseCategory: string;
  newCourseDescription: string;
  offerName: string;
  academicTerm: string;
  modality: string;
  excusedAttendancePolicy: ExcusedAttendancePolicy | "inherit";
  durationType: "calendar_period" | "workload";
  durationUnit: "monthly" | "bimonthly" | "quarterly" | "semester" | "annual" | "hours";
  durationValue: string;
  workloadHours: string;
  classDays: string;
  classTime: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
};

const initialValues: FormValues = {
  courseId: "",
  courseMode: "existing",
  newCourseTitle: "",
  newCourseLevel: "",
  newCourseCategory: "",
  newCourseDescription: "",
  offerName: "",
  academicTerm: "2026.2",
  modality: "Remota",
  excusedAttendancePolicy: "inherit",
  durationType: "calendar_period",
  durationUnit: "monthly",
  durationValue: "1",
  workloadHours: "40",
  classDays: "",
  classTime: "",
  startDate: "",
  endDate: "",
  startTime: "19:00",
  endTime: "21:00",
};

const periodLabels = { monthly: "mês", bimonthly: "bimestre", quarterly: "trimestre", semester: "semestre", annual: "ano", hours: "horas" };

export function InternalClassCreatePanel({ courses }: { courses: CourseOption[] }) {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>(initialValues);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openSection, setOpenSection] = useState<string | null>("course");

  const selectedCourse = courses.find((course) => String(course.id) === values.courseId);
  const usingNewCourse = values.courseMode === "new";
  const durationSummary = useMemo(() => {
    if (values.durationType === "workload") return `${values.workloadHours || "0"} horas de aprendizagem`;
    return `${values.durationValue || "1"} ${periodLabels[values.durationUnit]}`;
  }, [values.durationType, values.durationUnit, values.durationValue, values.workloadHours]);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setError(null);
  }

  function toggleSection(section: string) {
    setOpenSection((current) => current === section ? null : section);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!usingNewCourse && !values.courseId) { setOpenSection("course"); return setError("Selecione o curso que será a base desta turma ou crie um novo."); }
    if (usingNewCourse && values.newCourseTitle.trim().length < 3) { setOpenSection("course"); return setError("Informe o título do novo curso."); }
    if (usingNewCourse && !values.newCourseLevel) { setOpenSection("course"); return setError("Informe o nível do novo curso."); }
    if (!values.offerName.trim()) { setOpenSection("identity"); return setError("Informe um nome para a turma."); }
    if (!values.startDate || !values.endDate) { setOpenSection("schedule"); return setError("Informe as datas de início e término da turma."); }
    if (values.endDate < values.startDate) { setOpenSection("schedule"); return setError("A data de término deve ser posterior ao início."); }
    if (!values.classDays) { setOpenSection("schedule"); return setError("Selecione pelo menos um dia da semana."); }
    if (values.endTime <= values.startTime) { setOpenSection("schedule"); return setError("O horário final deve ser posterior ao horário inicial."); }
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/course-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // Curso novo + oferta numa chamada só (transação no servidor):
          // curso órfão sem vínculo não pode ser assumido depois (N1).
          ...(usingNewCourse
            ? { newCourse: { title: values.newCourseTitle.trim(), level: values.newCourseLevel, category: values.newCourseCategory.trim() || null, description: values.newCourseDescription.trim() || null } }
            : { courseId: Number(values.courseId) }),
          offerName: values.offerName.trim(), academicTerm: values.academicTerm.trim(), modality: values.modality, excusedAttendancePolicy: values.excusedAttendancePolicy,
          classDays: values.classDays.trim() || null, classTime: `${values.startTime} às ${values.endTime}`, startDate: values.startDate, endDate: values.endDate, workloadHours: Number(values.workloadHours || 40),
          durationType: values.durationType, durationValue: Number(values.durationValue || 1), durationUnit: values.durationUnit, status: "draft",
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível criar a turma interna.");
      router.push(`/professor/turmas-internas/${payload.offer.id}`);
      router.refresh();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Não foi possível criar a turma interna.");
      setIsSubmitting(false);
    }
  }

  const closePanel = () => router.push("/professor/turmas-internas");
  const inputClass = "mt-1.5 min-h-11 w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10";
  const sectionClass = "rounded-2xl border border-border/80 bg-background/65 p-4 shadow-sm sm:p-5";

  return <section className="surface-card overflow-hidden border-primary/25 bg-brand-50/80 p-0 shadow-sm dark:border-brand-950/60 dark:bg-primary/10" aria-labelledby="create-internal-class-title">
    <div className="border-b border-primary/15 px-5 py-5 sm:px-7 sm:py-6 dark:border-primary/25">
      <div className="flex items-start justify-between gap-4">
        <div><p className="text-xs font-black uppercase tracking-[0.16em] text-primary">Novo registro interno</p><h2 id="create-internal-class-title" className="mt-1 text-2xl font-black tracking-tight text-foreground">Criar turma interna</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Configure uma oferta acadêmica dentro da plataforma. Você poderá ajustar alunos, materiais e conteúdo depois.</p></div>
        <button type="button" onClick={closePanel} aria-label="Fechar formulário de nova turma" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="mt-5 flex items-center gap-2 text-xs font-bold text-muted-foreground"><span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white">1</span><span>Configuração</span><span className="h-px w-8 bg-border" /><span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border">2</span><span>Gestão pós-criação</span></div>
    </div>
    <form onSubmit={handleSubmit} className="grid gap-4 p-5 sm:p-7">
      <div className={sectionClass}><button type="button" aria-expanded={openSection === "course"} aria-controls="internal-create-course" onClick={() => toggleSection("course")} className="flex min-h-11 w-full items-center justify-between gap-3 text-left"><span><span className="text-xs font-black uppercase tracking-[0.14em] text-primary">01 · Base acadêmica</span><span className="mt-1 block text-base font-black text-foreground">Qual curso dará origem à turma?</span></span><ChevronDown className={`transition ${openSection === "course" ? "rotate-180" : ""}`} size={18} /></button>{openSection === "course" && <div id="internal-create-course" className="mt-4 grid gap-4 sm:grid-cols-2"><div className="sm:col-span-2 grid gap-2 sm:grid-cols-2"><button type="button" aria-pressed={!usingNewCourse} onClick={() => update("courseMode", "existing")} className={`rounded-full border px-4 py-3 text-left text-sm font-bold ${!usingNewCourse ? "border-primary bg-primary/5 text-brand-800 dark:bg-brand-950/30 dark:text-brand-100" : "border-border text-muted-foreground"}`}>Usar curso existente<span className="mt-1 block text-xs font-normal">Reutilizar conteúdo já cadastrado</span></button><button type="button" aria-pressed={usingNewCourse} onClick={() => update("courseMode", "new")} className={`rounded-full border px-4 py-3 text-left text-sm font-bold ${usingNewCourse ? "border-primary bg-primary/5 text-brand-800 dark:bg-brand-950/30 dark:text-brand-100" : "border-border text-muted-foreground"}`}>Criar curso novo<span className="mt-1 block text-xs font-normal">Começar a estrutura acadêmica agora</span></button></div>{!usingNewCourse ? <label className="text-sm font-bold text-foreground sm:col-span-2">Curso base<select name="courseId" value={values.courseId} onChange={(event) => update("courseId", event.target.value)} className={inputClass} required><option value="" disabled>{courses.length ? "Selecione um curso existente" : "Nenhum curso disponível"}</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title} · {course.level}</option>)}</select></label> : <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold text-foreground">Título do curso<input value={values.newCourseTitle} onChange={(event) => update("newCourseTitle", event.target.value)} maxLength={255} placeholder="Ex.: Inglês para viagens" className={inputClass} /></label><label className="text-sm font-bold text-foreground">Nível<select value={values.newCourseLevel} onChange={(event) => update("newCourseLevel", event.target.value)} className={inputClass}><option value="">Selecione</option><option>A1</option><option>A2</option><option>B1</option><option>B2</option><option>C1</option><option>C2</option></select></label><label className="text-sm font-bold text-foreground">Categoria<input value={values.newCourseCategory} onChange={(event) => update("newCourseCategory", event.target.value)} placeholder="Ex.: Inglês geral" className={inputClass} /></label><label className="text-sm font-bold text-foreground">Descrição<textarea value={values.newCourseDescription} onChange={(event) => update("newCourseDescription", event.target.value)} rows={3} placeholder="Apresente o objetivo do curso" className={inputClass} /></label></div>}{selectedCourse && <p className="flex items-start gap-2 rounded-xl bg-primary/5 px-3 py-2.5 text-xs leading-5 text-brand-800 dark:bg-brand-950/30 dark:text-brand-200"><Info size={15} className="mt-0.5 shrink-0" />A turma usará o conteúdo e a estrutura de {selectedCourse.title}. A criação não copia alunos nem cria uma turma externa.</p>}</div>}</div>
      <div className={sectionClass}><button type="button" aria-expanded={openSection === "identity"} aria-controls="internal-create-identity" onClick={() => toggleSection("identity")} className="flex min-h-11 w-full items-center justify-between gap-3 text-left"><span><span className="text-xs font-black uppercase tracking-[0.14em] text-primary">02 · Identidade</span><span className="mt-1 block text-base font-black text-foreground">Como os alunos reconhecerão esta turma?</span></span><ChevronDown className={`transition ${openSection === "identity" ? "rotate-180" : ""}`} size={18} /></button>{openSection === "identity" && <div id="internal-create-identity" className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold text-foreground">Nome da turma<input name="offerName" value={values.offerName} onChange={(event) => update("offerName", event.target.value)} maxLength={180} placeholder="Ex.: Inglês B1 — noite" className={inputClass} required /></label><label className="text-sm font-bold text-foreground">Período acadêmico<input name="academicTerm" value={values.academicTerm} onChange={(event) => update("academicTerm", event.target.value)} maxLength={80} placeholder="Ex.: 2026.2" className={inputClass} required /></label><label className="text-sm font-bold text-foreground">Modalidade<select name="modality" value={values.modality} onChange={(event) => update("modality", event.target.value)} className={inputClass}><option>Remota</option><option>Presencial</option><option>Híbrida</option></select></label><ExcusedPolicySelect allowInherit value={values.excusedAttendancePolicy} onChange={(value) => update("excusedAttendancePolicy", value)} /></div>}</div>
      <div className={sectionClass}><button type="button" aria-expanded={openSection === "duration"} aria-controls="internal-create-duration" onClick={() => toggleSection("duration")} className="flex min-h-11 w-full items-center justify-between gap-3 text-left"><span><span className="text-xs font-black uppercase tracking-[0.14em] text-primary">03 · Duração</span><span className="mt-1 block text-base font-black text-foreground">Defina o ritmo de aprendizagem</span></span><ChevronDown className={`transition ${openSection === "duration" ? "rotate-180" : ""}`} size={18} /></button>{openSection === "duration" && <div id="internal-create-duration" className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold text-foreground">Formato<select name="durationType" value={values.durationType} onChange={(event) => update("durationType", event.target.value as FormValues["durationType"])} className={inputClass}><option value="calendar_period">Período de calendário</option><option value="workload">Carga horária</option></select></label>{values.durationType === "calendar_period" ? <label className="text-sm font-bold text-foreground">Unidade<select name="durationUnit" value={values.durationUnit} onChange={(event) => update("durationUnit", event.target.value as FormValues["durationUnit"])} className={inputClass}><option value="monthly">Mensal</option><option value="bimonthly">Bimestral</option><option value="quarterly">Trimestral</option><option value="semester">Semestral</option><option value="annual">Anual</option></select></label> : <label className="text-sm font-bold text-foreground">Horas<input name="workloadHours" value={values.workloadHours} onChange={(event) => update("workloadHours", event.target.value)} type="number" min="1" max="1000" step="1" className={inputClass} /></label>}<label className="text-sm font-bold text-foreground">Quantidade de unidades<input name="durationValue" value={values.durationValue} onChange={(event) => update("durationValue", event.target.value)} type="number" min="1" step="1" className={inputClass} /></label><div className="flex items-end rounded-xl border border-dashed border-primary/25 bg-primary/5 px-3.5 py-3 text-sm font-bold text-brand-800 dark:border-brand-900 dark:bg-brand-950/30 dark:text-brand-200">{durationSummary}</div></div>}</div>
      <div className={sectionClass}><button type="button" aria-expanded={openSection === "schedule"} aria-controls="internal-create-schedule" onClick={() => toggleSection("schedule")} className="flex min-h-11 w-full items-center justify-between gap-3 text-left"><span><span className="text-xs font-black uppercase tracking-[0.14em] text-primary">04 · Calendário real</span><span className="mt-1 block text-base font-black text-foreground">Quando os encontros acontecem?</span></span><ChevronDown className={`transition ${openSection === "schedule" ? "rotate-180" : ""}`} size={18} /></button>{openSection === "schedule" && <div id="internal-create-schedule" className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold text-foreground">Primeiro encontro<input name="startDate" type="date" value={values.startDate} onChange={(event) => update("startDate", event.target.value)} className={inputClass} required /></label><label className="text-sm font-bold text-foreground">Último encontro<input name="endDate" type="date" value={values.endDate} onChange={(event) => update("endDate", event.target.value)} className={inputClass} required /></label><fieldset className="sm:col-span-2"><legend className="text-sm font-bold text-foreground">Dias da semana</legend><div className="mt-2 flex flex-wrap gap-2">{[["1","Seg"],["2","Ter"],["3","Qua"],["4","Qui"],["5","Sex"],["6","Sáb"],["0","Dom"]].map(([value, label]) => { const selected = values.classDays.split(",").filter(Boolean).includes(value); return <button key={value} type="button" aria-pressed={selected} onClick={() => update("classDays", selected ? values.classDays.split(",").filter((day) => day && day !== value).join(",") : [...values.classDays.split(",").filter(Boolean), value].join(","))} className={`min-h-11 rounded-full border px-3.5 text-base font-bold transition ${selected ? "border-primary bg-primary text-white" : "border-border bg-background text-muted-foreground hover:border-primary/25"}`}>{label}</button>; })}</div></fieldset><label className="text-sm font-bold text-foreground">Início<input name="startTime" type="time" value={values.startTime} onChange={(event) => update("startTime", event.target.value)} className={inputClass} required /></label><label className="text-sm font-bold text-foreground">Fim<input name="endTime" type="time" value={values.endTime} onChange={(event) => update("endTime", event.target.value)} className={inputClass} required /></label><div className="sm:col-span-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-3 text-sm text-brand-900 dark:border-brand-950/60 dark:bg-brand-950/20 dark:text-brand-100">{values.startDate && values.endDate && values.classDays ? `Encontros recorrentes de ${values.startDate} a ${values.endDate}, das ${values.startTime} às ${values.endTime}.` : "Defina intervalo, dias e horário para criar uma agenda real."}</div></div>}</div>
      {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-brand-300 bg-primary/10 px-3 py-3 text-sm font-semibold text-brand-800 dark:border-brand-900 dark:bg-primary/15 dark:text-brand-200"><Info size={17} className="mt-0.5 shrink-0" />{error}</p>}
      <div className="flex flex-col gap-3 border-t border-border/80 pt-5 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs leading-5 text-muted-foreground">A turma será criada como rascunho. Você poderá publicar quando estiver pronta.</p><div className="flex flex-col gap-2 sm:flex-row"><button type="button" onClick={closePanel} className="min-h-11 rounded-lg border border-border px-4 py-2.5 text-sm font-bold text-foreground transition hover:bg-background">Cancelar</button><button type="submit" disabled={isSubmitting || (!usingNewCourse && courses.length === 0)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Criando turma...</> : <><CheckCircle2 size={16} aria-hidden="true" /> Criar turma interna</>}</button></div></div>
    </form>
  </section>;
}
