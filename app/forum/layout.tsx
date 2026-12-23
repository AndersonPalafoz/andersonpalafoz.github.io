import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Fórum | Anderson Palafoz",
  robots: { index: false, follow: true },
};

export default function ForumLayout({ children }: { children: ReactNode }) {
  return children;
}
