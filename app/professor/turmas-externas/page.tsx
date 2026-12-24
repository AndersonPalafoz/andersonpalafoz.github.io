import { ExternalClassesManager } from "@/components/external-classes-manager";
import { ExternalClassesPageHeader, ExternalClassesSectionNav } from "@/components/external-classes-section-nav";

export const metadata = { title: "Turmas externas | Anderson Palafoz" };

export default function ExternalClassesPage() {
  return <main className="min-h-screen bg-muted/60 px-4 py-6 text-foreground dark:bg-background dark:text-foreground sm:px-6 lg:px-8"><div className="page-container space-y-6"><ExternalClassesPageHeader eyebrow="Área externa" title="Turmas externas" description="Escolha uma área para trabalhar: crie, gerencie turmas ou organize alunos." /><ExternalClassesSectionNav /><p className="text-base"><a href="/api/professor/external-classes/ical" download className="inline-flex min-h-11 items-center rounded-full border border-border bg-white px-4 font-bold text-foreground hover:bg-muted dark:bg-card">Baixar calendário das turmas (.ics)</a> <span className="text-muted-foreground">Arquivo das suas turmas externas para importar no seu calendário; baixar de novo atualiza a cópia.</span></p><ExternalClassesManager /></div></main>;
}
