import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Confirmar e-mail | Anderson Palafoz",
  description: "Confirme o e-mail da sua conta de aluno com Anderson Palafoz.",
};

export default function VerificarEmailLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
