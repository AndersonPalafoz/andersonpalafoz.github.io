import { publicMetadata } from "@/lib/seo";
import { objectiveBySlug } from "@/lib/objectives";
import { ObjectivePage } from "@/components/objective-page";

export const metadata = publicMetadata({
  title: "Inglês para viagem e conversação | Anderson Palafoz",
  description: "Aulas de inglês para viagem e conversação com Anderson Palafoz, em Salvador e online: situações reais para viajar e conversar, do A1 ao B2. Experimental online gratuita.",
  path: "/objetivos/viagem-e-conversacao",
});

export default function Page() {
  return <ObjectivePage objective={objectiveBySlug("viagem-e-conversacao")} />;
}
