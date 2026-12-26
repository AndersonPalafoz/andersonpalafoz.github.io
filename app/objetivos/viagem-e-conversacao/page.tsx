import { publicMetadata } from "@/lib/seo";
import { objectiveBySlug } from "@/lib/objectives";
import { ObjectivePage } from "@/components/objective-page";

export const metadata = publicMetadata({
  title: "Inglês para viagem e conversação | Anderson Palafoz",
  description: "Inglês para viagem e conversação com Anderson Palafoz, em Salvador e online: hotel, restaurante, transporte, compras e imprevistos praticados em voz alta, do básico ao intermediário. Experimental online gratuita.",
  path: "/objetivos/viagem-e-conversacao",
});

export default function Page() {
  return <ObjectivePage objective={objectiveBySlug("viagem-e-conversacao")} />;
}
