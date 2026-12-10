import type { Metadata } from "next";

export const metadata: Metadata = { title: "Prática de speaking | Anderson Palafoz" };

export default function IaTesteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
