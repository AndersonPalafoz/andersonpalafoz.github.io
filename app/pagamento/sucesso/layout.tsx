import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Pagamento confirmado | Anderson Palafoz",
  description: "Seu pagamento foi confirmado. Seu acesso ao curso já está sendo liberado.",
};

export default function PagamentoSucessoLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
