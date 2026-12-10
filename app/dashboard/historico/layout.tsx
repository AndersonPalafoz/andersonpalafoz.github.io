import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Meu histórico | Anderson Palafoz",
};

export default function HistoricoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
