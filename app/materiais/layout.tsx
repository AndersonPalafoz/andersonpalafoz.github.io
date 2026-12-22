import type { ReactNode } from "react";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Materiais de inglês | Anderson Palafoz",
  description: "Guias e materiais de inglês de Anderson Palafoz, do A1 ao C2: guias gratuitos para baixar e materiais completos para continuar estudando.",
  path: "/materiais",
});

export default function MateriaisLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
