import { BookOpen, CalendarDays, ExternalLink, Users } from "lucide-react";
import { COURSE_TYPE_OPTIONS } from "@/lib/course-types";

const TYPE_ICONS = [BookOpen, Users, BookOpen, ExternalLink, CalendarDays];

export function CourseTypeLegend() {
  return (
    <details className="group surface-card mb-10 overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset sm:p-6">
        <span>
          <span className="eyebrow">Escolha o formato ideal</span>
          <span className="mt-1 block text-lg font-black text-foreground">Como funcionam os tipos de curso?</span>
          <span className="mt-1 block text-sm text-muted-foreground">Entenda o acesso, o contato com o professor e a forma de participação antes de escolher.</span>
        </span>
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary transition-transform duration-200 group-open:rotate-180 dark:bg-primary/15 dark:text-brand-200">⌄</span>
      </summary>
      <ul className="divide-y divide-border border-t border-border bg-muted/20 p-5 sm:p-6">
        {COURSE_TYPE_OPTIONS.map((courseType, index) => {
          const Icon = TYPE_ICONS[index];
          return (
            <li key={courseType.id} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
              <span className={`mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${courseType.accentClassName}`} aria-hidden="true">
                <Icon size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-black text-foreground">
                  {courseType.shortLabel} <span className="ml-1 text-[10px] font-black uppercase tracking-wide text-muted-foreground">Tipo {courseType.id}</span>
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">{courseType.description}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
