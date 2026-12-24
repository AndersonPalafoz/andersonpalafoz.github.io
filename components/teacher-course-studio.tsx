"use client";

import { useState } from "react";
import { BookPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProfessorCoursesList } from "@/components/professor-courses-list";

type TeacherCourse = { id: number; title: string; level: string; category?: string | null; modules?: number };

export function TeacherCourseStudio({ initialCourses }: { initialCourses: TeacherCourse[] }) {
  const [courses, setCourses] = useState(initialCourses);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", level: "A1", category: "Curso de Inglês", modules: "1" });

  async function createCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.title.trim()) { toast.error("Informe o título do curso."); return; }
    try {
      setSaving(true);
      const response = await fetch("/api/admin/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Sem preço/gratuidade: quem define preço e publicação é a
        // administração. Pedir preço aqui e o servidor zerar em silêncio
        // enganava o professor.
        body: JSON.stringify({ title: form.title.trim(), level: form.level, category: form.category.trim() || null, modules: Math.max(0, Number(form.modules) || 0) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Não foi possível criar o curso.");
      // A rota responde um array com o curso criado (contrato também usado
      // pelo admin); ler como objeto gerava curso sem id na lista.
      const course = Array.isArray(data) ? data[0] : data?.course ?? data;
      if (!course || !Number.isInteger(course.id)) throw new Error("O curso foi criado, mas a resposta veio incompleta. Recarregue a página para vê-lo na lista.");
      setCourses((current) => [{ id: course.id, title: course.title, level: course.level, category: course.category, modules: course.modules ?? 0 }, ...current.filter((item) => item.id !== course.id)]);
      setForm({ title: "", level: "A1", category: "Curso de Inglês", modules: "1" });
      toast.success("Curso criado e vinculado a você como rascunho. Acrescente módulos; preço e publicação são definidos pela administração.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível criar o curso.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={createCourse} className="surface-card grid gap-4 p-5 sm:grid-cols-2 sm:p-6" aria-label="Criar curso">
        <div className="sm:col-span-2"><h2 className="flex items-center gap-2 text-lg font-black text-foreground"><BookPlus className="text-primary" size={21} /> Criar curso</h2><p className="mt-1 text-sm text-muted-foreground">Comece com o essencial e acrescente módulos na trilha. O curso nasce vinculado a você, como rascunho: preço e publicação são definidos pela administração.</p></div>
        <label className="text-xs font-bold text-muted-foreground">Título<input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="field-control mt-1 w-full text-sm" placeholder="Ex.: English for Beginners A1" /></label>
        <label className="text-xs font-bold text-muted-foreground">Nível<select value={form.level} onChange={(event) => setForm({ ...form, level: event.target.value })} className="field-control mt-1 w-full text-sm">{["A1", "A2", "B1", "B2", "C1", "C2"].map((level) => <option key={level} value={level}>{level}</option>)}</select></label>
        <label className="text-xs font-bold text-muted-foreground">Categoria<input value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="field-control mt-1 w-full text-sm" placeholder="Curso de Inglês" /></label>
        <label className="text-xs font-bold text-muted-foreground">Módulos iniciais<input type="number" min="0" max="100" value={form.modules} onChange={(event) => setForm({ ...form, modules: event.target.value })} className="field-control mt-1 w-full text-sm" /></label>
        <div className="flex items-end justify-end sm:col-span-2"><Button type="submit" disabled={saving} className="min-h-11 w-full bg-primary text-white hover:bg-primary/90 sm:w-auto">{saving ? <Loader2 className="mr-2 animate-spin" size={16} /> : <BookPlus className="mr-2" size={16} />} Criar curso</Button></div>
      </form>
      <ProfessorCoursesList key={courses.map((course) => course.id).join(",")} initialCourses={courses} />
    </div>
  );
}
