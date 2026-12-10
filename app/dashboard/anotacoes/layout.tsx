import type { Metadata } from "next";

export const metadata: Metadata = { title: "Minhas anotações | Anderson Palafoz" };

export default function AnotacoesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
