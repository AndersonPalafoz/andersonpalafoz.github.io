import { Home, MonitorSmartphone, Users } from "lucide-react";

const FORMATS = [
  { icon: MonitorSmartphone, title: "Individual online", text: "Aula de 1 hora só para você, de onde estiver. R$ 75/hora, com pacotes." },
  { icon: Home, title: "Individual presencial", text: "Na residência do aluno, em Salvador. R$ 100/hora; bairro e deslocamento confirmados antes de fechar." },
  { icon: Users, title: "Turma online", text: "Só online, de 4 a 8 alunos, com 2 aulas por semana. R$ 450 por aluno/mês (cerca de 8h/mês = R$ 56,25/hora); dias e horário confirmados antes da matrícula." },
];

export function CourseTypeLegend() {
  return (
    <details className="group surface-card mb-10 overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset sm:p-6">
        <span>
          <span className="eyebrow">Escolha o formato ideal</span>
          <span className="mt-1 block text-lg font-black text-foreground">Como funcionam os formatos de aula?</span>
          <span className="mt-1 block text-base text-muted-foreground">Preço, contato com o professor e forma de participação antes de escolher.</span>
        </span>
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/5 text-primary transition-transform duration-200 group-open:rotate-180 dark:bg-primary/15 dark:text-brand-200">⌄</span>
      </summary>
      <ul className="divide-y divide-border border-t border-border bg-muted/20 p-5 sm:p-6">
        {FORMATS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
            <span className="mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white dark:bg-[#B5121B]" aria-hidden="true"><Icon size={17} /></span>
            <span className="min-w-0">
              <span className="block text-base font-black text-foreground">{title}</span>
              <span className="mt-1 block text-base leading-6 text-muted-foreground">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
