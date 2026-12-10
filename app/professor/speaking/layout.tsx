import type { Metadata } from "next";

export const metadata: Metadata = { title: "Gravações de speaking dos alunos | Anderson Palafoz" };

export default function SpeakingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
