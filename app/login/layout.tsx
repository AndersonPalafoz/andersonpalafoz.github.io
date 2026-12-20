import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Entrar | Anderson Palafoz",
  description: "Entre na sua área de aluno para ver seus cursos e materiais de inglês com Anderson Palafoz.",
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
