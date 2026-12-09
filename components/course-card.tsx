import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CourseCardProps {
  id: number;
  level: string;
  title: string;
  description: string;
}

export function CourseCard({ id, level, title, description }: CourseCardProps) {
  return (
    <article className="surface-card interactive-card group relative flex h-full flex-col overflow-hidden rounded-3xl p-5 sm:p-6">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary to-brand-700 opacity-80" aria-hidden="true" />
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex rounded-full bg-primary/5 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-primary dark:bg-primary/15 dark:text-brand-300">{level}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/5 text-primary transition-transform group-hover:rotate-6 dark:bg-primary/15">
          <BookOpen size={18} aria-hidden="true" />
        </span>
      </div>
      <h3 className="mt-5 text-xl font-black tracking-tight text-foreground">{title}</h3>
      <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{description}</p>
      <Button asChild variant="outline" className="mt-6 w-full">
        <Link href={`/cursos/${id}`}>Ver detalhes <ArrowRight size={16} /></Link>
      </Button>
    </article>
  );
}
