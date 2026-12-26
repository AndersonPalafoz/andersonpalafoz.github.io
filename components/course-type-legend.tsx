import { Home, MonitorSmartphone, Users } from "lucide-react";

const FORMATS = [
  {
    icon: MonitorSmartphone,
    title: "Individual online",
    price: "R$ 75/hora",
    details: ["Aula de 1 hora, de onde estiver", "Pacotes disponíveis"],
  },
  {
    icon: Home,
    title: "Individual presencial",
    price: "R$ 100/hora",
    details: ["Na residência do aluno, em Salvador", "Bairro e deslocamento confirmados antes de fechar"],
  },
  {
    icon: Users,
    title: "Turma online",
    price: "R$ 450 por aluno/mês",
    details: [
      "Só online · 4 a 8 alunos · 2 aulas por semana",
      "Cerca de 8h/mês = R$ 56,25/hora",
      "Dias e horário confirmados antes da matrícula",
    ],
  },
];

export function CourseTypeLegend() {
  return (
    <details open className="group mb-8">
      <summary className="mb-3 flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-xl font-black text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        Como funcionam os formatos de aula?
        <span aria-hidden="true" className="text-primary transition-transform group-open:rotate-180 dark:text-brand-300">⌄</span>
      </summary>
      <div className="grid gap-3 md:grid-cols-3" aria-label="Formatos e preços">
      {FORMATS.map(({ icon: Icon, title, price, details }) => (
        <article key={title} className="surface-card bg-white p-5 text-[#14213D] dark:bg-[#14213D] dark:text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-white dark:bg-[#B5121B]" aria-hidden="true">
              <Icon size={20} />
            </span>
            <h3 className="font-black text-foreground">{title}</h3>
          </div>
          <p className="mt-4 text-2xl font-black leading-tight text-primary dark:text-brand-300">{price}</p>
          <ul className="mt-3 space-y-1 text-base leading-6 text-muted-foreground">
            {details.map((detail) => <li key={detail}>{detail}</li>)}
          </ul>
        </article>
      ))}
      </div>
      <p className="mt-3 text-base leading-6 text-muted-foreground">É um curso livre de idiomas, sem reconhecimento do MEC. O certificado é meu, de conclusão do curso; não é diploma nem certificado oficial de proficiência.</p>
    </details>
  );
}
