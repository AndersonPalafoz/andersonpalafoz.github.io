import type { Metadata } from "next";

export const metadata: Metadata = { title: "Alunos | Anderson Palafoz" };

export default function AlunosLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
