import type { Metadata } from "next";

export const metadata: Metadata = { title: "Meus cursos salvos | Anderson Palafoz" };

export default function DesejosLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
