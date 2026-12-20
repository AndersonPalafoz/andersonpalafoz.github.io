import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Criar conta | Anderson Palafoz",
  description: "Crie sua conta de aluno para acessar cursos e materiais de inglês com Anderson Palafoz.",
  robots: { index: false, follow: false },
};

export default function CadastroLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
