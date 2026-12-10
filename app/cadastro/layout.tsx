import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Criar conta | Anderson Palafoz",
  description: "Crie sua conta para acessar cursos e materiais de inglês com Anderson Palafoz.",
};

export default function CadastroLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
