import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Fórum | Anderson Palafoz",
  description: "Tire dúvidas de inglês, pratique e converse com outros alunos no fórum de Anderson Palafoz.",
};

export default function ForumLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
