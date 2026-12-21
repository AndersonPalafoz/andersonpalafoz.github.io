import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Redefinir senha | Anderson Palafoz",
  description: "Crie uma nova senha para acessar sua conta de aluno com Anderson Palafoz.",
};

export default function RedefinirSenhaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
