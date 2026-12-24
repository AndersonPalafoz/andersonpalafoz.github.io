import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Convite de professor | Anderson Palafoz",
  description: "Aceite do convite para atuar como professor na plataforma Anderson Palafoz.",
};

export default function ConviteProfessorLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
