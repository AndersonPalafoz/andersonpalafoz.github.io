import type { Metadata } from "next";

export const metadata: Metadata = { title: "Calendário e prazos | Anderson Palafoz" };

export default function CalendarioLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
