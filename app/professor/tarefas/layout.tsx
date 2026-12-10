import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tarefas, checklists e anexos | Anderson Palafoz" };

export default function TarefasLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
