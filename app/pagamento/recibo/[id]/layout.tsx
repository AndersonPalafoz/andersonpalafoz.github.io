import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Recibo de pagamento | Anderson Palafoz",
  description: "Veja o recibo do seu pagamento do curso de inglês com Anderson Palafoz.",
};

export default function PagamentoReciboLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
