import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Primeiro acesso | Anderson Palafoz",
  description: "Defina sua senha e ative sua conta para começar a estudar inglês com Anderson Palafoz.",
};

export default function PrimeiroAcessoLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
