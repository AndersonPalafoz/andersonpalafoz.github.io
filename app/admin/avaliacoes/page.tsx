"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bold, ChevronLeft, Heading2, ImagePlus, Italic, List, Loader2, Save, Strikethrough, Underline, X } from "lucide-react";
import { toast } from "sonner";
import DOMPurify from "dompurify";
import { ASSESSMENT_HTML_CONFIG } from "@/lib/assessment-html";
import { Button } from "@/components/ui/button";
import { buildAssessmentImageHtml } from "@/lib/assessment-image";

interface Course { id: number; title: string; level: string; }
interface Activity { id: number; courseId: number; title: string; description: string | null; type: string; dueDate: string | null; courseTitle: string; }
const toolbarItems = [
  { command: "bold", label: "Negrito", icon: Bold },
  { command: "italic", label: "Itálico", icon: Italic },
  { command: "underline", label: "Sublinhado", icon: Underline },
  { command: "strikeThrough", label: "Riscado", icon: Strikethrough },
  { command: "insertUnorderedList", label: "Lista", icon: List },
];

// Defesa em profundidade (Item 12): o HTML já é sanitizado no servidor
// antes de salvar, e é sanitizado de novo aqui antes de renderizar —
// descrições antigas, salvas antes da correção, também passam pelo filtro.
const safeActivityHtml = (html: string | null) =>
  DOMPurify.sanitize(html || "", ASSESSMENT_HTML_CONFIG);

export default function AdminAvaliacoesPage() {
  const editorRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"quiz" | "exercise" | "assignment" | "speaking">("quiz");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [loading, setLoading] = useState(true);

  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [imageWidth, setImageWidth] = useState<string>("100%");

  const loadData = async () => {
    try {
      const [courseResponse, activityResponse] = await Promise.all([fetch("/api/courses", { cache: "no-store" }), fetch("/api/admin/activities", { cache: "no-store" })]);
      const coursePayload = await courseResponse.json();
      const activityPayload = await activityResponse.json();
      if (!courseResponse.ok) throw new Error(coursePayload.error || "Não foi possível carregar os cursos.");
      if (!activityResponse.ok) throw new Error(activityPayload.error || "Não foi possível carregar as avaliações.");
      setCourses(coursePayload.courses || []);
      setActivities(activityPayload.activities || []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar a página.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const applyCommand = (command: string) => { editorRef.current?.focus(); document.execCommand(command, false); };
  const applyHeading = () => { editorRef.current?.focus(); document.execCommand("formatBlock", false, "h3"); };

  const handleImageSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Selecione um arquivo de imagem."); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("A imagem deve ter no máximo 5 MB."); return; }

    try {
      setUploadingImage(true);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("context", "assessment-image");
      const response = await fetch("/api/upload", { method: "POST", body: formData });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível enviar a imagem.");
      setPendingImageUrl(payload.url);
      setImageWidth("100%");
      toast.success("Imagem enviada. Ajuste o tamanho e clique em Inserir.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar a imagem.");
    } finally {
      setUploadingImage(false);
    }
  };

  const confirmInsertImage = () => {
    if (!pendingImageUrl) return;
    editorRef.current?.focus();
    const html = buildAssessmentImageHtml(pendingImageUrl, imageWidth as "30%" | "50%" | "80%" | "100%");
    document.execCommand("insertHTML", false, html);
    setPendingImageUrl(null);
    toast.success("Imagem inserida no enunciado.");
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const description = editorRef.current?.innerHTML || "";
    if (!courseId || !title.trim() || !description.replace(/<[^>]+>/g, "").trim()) {
      toast.error("Selecione o curso, informe o título e escreva o enunciado.");
      return;
    }
    try {
      setSaving(true);
      const response = await fetch("/api/admin/activities", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ courseId: Number(courseId), title, description, type, dueDate: dueDate || undefined }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível salvar a avaliação.");
      toast.success("Prova ou atividade criada com conteúdo formatado.");
      setTitle(""); setCourseId(""); setDueDate("");
      if (editorRef.current) editorRef.current.innerHTML = "";
      await loadData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar a avaliação.");
    } finally { setSaving(false); }
  };

  if (loading) return <div className="flex min-h-64 items-center justify-center"><Loader2 className="animate-spin text-primary" size={32} /></div>;

  return (
    <div className="min-h-screen bg-background pb-12">
      <header className="border-b border-border bg-card text-card-foreground"><div className="mx-auto max-w-7xl px-4 py-6 sm:px-6"><Link href="/admin" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-primary"><ChevronLeft size={16} /> Painel administrativo</Link><h1 className="text-3xl font-black tracking-tight text-foreground">Provas e atividades</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Eu crio as questões com formatação visual, imagens, vínculo com o curso e prazo de entrega.</p></div></header>
      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] sm:px-6">
        <form onSubmit={handleSave} className="rounded-2xl border border-border bg-card text-card-foreground p-5 shadow-sm sm:p-6">
          <div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-primary">Nova avaliação</p><h2 className="mt-1 text-xl font-black text-foreground">Editor de questão</h2></div>
          <div className="space-y-4">
            <label className="block text-sm font-bold text-foreground">Curso<select value={courseId} onChange={(event) => setCourseId(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-border bg-card text-card-foreground px-3 text-sm font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-primary/15"><option value="">Selecione um curso</option>{courses.map((course) => <option key={course.id} value={course.id}>{course.title} — {course.level}</option>)}</select></label>
            <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-bold text-foreground">Título<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ex.: Quiz — Simple Present" className="mt-2 h-11 w-full rounded-xl border border-border px-3 text-sm font-normal outline-none focus:border-brand-500 focus:ring-2 focus:ring-primary/15" /></label><label className="block text-sm font-bold text-foreground">Tipo<select value={type} onChange={(event) => setType(event.target.value as typeof type)} className="mt-2 h-11 w-full rounded-xl border border-border bg-card text-card-foreground px-3 text-sm font-normal outline-none focus:border-brand-500"><option value="quiz">Quiz</option><option value="exercise">Exercício</option><option value="assignment">Tarefa</option><option value="speaking">Speaking</option></select></label></div>
            <label className="block text-sm font-bold text-foreground">Prazo (opcional)<input type="datetime-local" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className="mt-2 h-11 w-full rounded-xl border border-border px-3 text-sm font-normal outline-none focus:border-brand-500" /></label>
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-1 rounded-t-xl border border-b-0 border-border bg-background p-2"><button type="button" onClick={applyHeading} aria-label="Título da questão" title="Título da questão" className="rounded-full p-2 text-muted-foreground hover:bg-card hover:text-primary"><Heading2 size={17} /></button>{toolbarItems.map(({ command, label, icon: Icon }) => <button key={command} type="button" onClick={() => applyCommand(command)} aria-label={label} title={label} className="rounded-full p-2 text-muted-foreground hover:bg-card hover:text-primary"><Icon size={17} /></button>)}<span className="mx-1 h-5 w-px bg-border" /><button type="button" onClick={() => imageInputRef.current?.click()} disabled={uploadingImage} aria-label="Inserir imagem" title="Inserir imagem" className="inline-flex items-center gap-1 rounded-full p-2 text-muted-foreground hover:bg-card hover:text-primary disabled:opacity-50"><ImagePlus size={17} /> <span className="hidden text-xs font-bold sm:inline">{uploadingImage ? "Enviando..." : "Imagem"}</span></button><input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleImageSelected} className="hidden" /></div>
              <div ref={editorRef} contentEditable suppressContentEditableWarning role="textbox" aria-label="Enunciado formatado da questão" data-placeholder="Escreva o enunciado, inclua exemplos, instruções, alternativas e imagens..." className="min-h-56 rounded-b-xl border border-border p-4 text-sm leading-7 outline-none focus:border-brand-500 focus:ring-2 focus:ring-primary/15 [&:empty]:before:text-muted-foreground [&:empty]:before:content-[attr(data-placeholder)]" />
              <p className="mt-2 text-xs text-muted-foreground">Imagens JPG, PNG, WEBP ou GIF de até 5 MB. Você poderá ajustar o tamanho antes de inserir.</p>
            </div>
            <Button type="submit" disabled={saving || uploadingImage} className="h-11 w-full rounded-full bg-primary font-bold text-white hover:bg-primary/90">{saving ? <Loader2 size={17} className="mr-2 animate-spin" /> : <Save size={17} className="mr-2" />} Salvar prova ou atividade</Button>
          </div>
        </form>

        <section className="rounded-2xl border border-border bg-card text-card-foreground p-5 shadow-sm sm:p-6"><div className="mb-5"><p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Conteúdo publicado</p><h2 className="mt-1 text-xl font-black text-foreground">Avaliações recentes</h2></div><div className="space-y-3">{activities.map((activity) => <article key={activity.id} className="rounded-xl border border-border bg-background p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-sm font-black text-foreground">{activity.title}</h3><p className="mt-1 text-xs text-muted-foreground">{activity.courseTitle} · {activity.type}</p></div><span className="rounded-full bg-primary/5 px-2.5 py-1 text-[11px] font-bold uppercase text-primary">{activity.dueDate ? `Prazo ${new Date(activity.dueDate).toLocaleDateString("pt-BR")}` : "Sem prazo"}</span></div><div className="prose prose-sm mt-3 max-w-none text-muted-foreground" dangerouslySetInnerHTML={{ __html: safeActivityHtml(activity.description) }} /></article>)}{activities.length === 0 && <div className="empty-state">Nenhuma avaliação criada ainda.</div>}</div></section>
      </main>

      {pendingImageUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-card text-card-foreground p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-border pb-4"><h3 className="text-lg font-black text-foreground">Pré-visualizar e ajustar imagem</h3><button onClick={() => setPendingImageUrl(null)} className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><X size={20} /></button></div>
            <div className="my-6 space-y-4">
              <div className="overflow-hidden rounded-xl border border-border bg-background p-3 text-center"><img src={pendingImageUrl} alt="Pré-visualização" style={{ width: imageWidth, maxWidth: "100%", height: "auto", margin: "0 auto", borderRadius: "8px" }} /></div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">Tamanho / Largura da imagem no enunciado</label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {[{ label: "Pequena (30%)", value: "30%" }, { label: "Média (50%)", value: "50%" }, { label: "Grande (80%)", value: "80%" }, { label: "Completa (100%)", value: "100%" }].map((opt) => <button key={opt.value} type="button" onClick={() => setImageWidth(opt.value)} className={`rounded-full border p-2.5 text-xs font-bold transition-all ${imageWidth === opt.value ? "border-primary bg-primary/5 text-primary shadow-xs" : "border-border bg-card text-card-foreground hover:bg-background"}`}>{opt.label}</button>)}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-border pt-4">
              <Button type="button" variant="outline" onClick={() => setPendingImageUrl(null)} className="rounded-full">Cancelar</Button>
              <Button type="button" onClick={confirmInsertImage} className="rounded-full bg-primary text-white hover:bg-primary/90">Inserir imagem</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
