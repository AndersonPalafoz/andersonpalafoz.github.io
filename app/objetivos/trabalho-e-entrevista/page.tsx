import { publicMetadata } from "@/lib/seo";
import { objectiveBySlug } from "@/lib/objectives";
import { ObjectivePage } from "@/components/objective-page";

export const metadata = publicMetadata({
  title: "Inglês para trabalho e entrevista | Anderson Palafoz",
  description: "Aulas de inglês para trabalho e entrevista com Anderson Palafoz, em Salvador e online: apresentação, reuniões e mensagens no seu nível, do A1 ao B2. Experimental online gratuita.",
  path: "/objetivos/trabalho-e-entrevista",
});

export default function Page() {
  return <ObjectivePage objective={objectiveBySlug("trabalho-e-entrevista")} />;
}
