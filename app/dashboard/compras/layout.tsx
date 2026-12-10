import type { Metadata } from "next";

export const metadata: Metadata = { title: "Minhas compras | Anderson Palafoz" };

export default function ComprasLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
