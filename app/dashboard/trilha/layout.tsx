import type { Metadata } from "next";

export const metadata: Metadata = { title: "Revisões recomendadas | Anderson Palafoz" };

export default function TrilhaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
