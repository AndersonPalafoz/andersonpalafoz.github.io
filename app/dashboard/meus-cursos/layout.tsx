import type { Metadata } from "next";

export const metadata: Metadata = { title: "Meus cursos, notas e frequência | Anderson Palafoz" };

export default function MeusCursosLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
