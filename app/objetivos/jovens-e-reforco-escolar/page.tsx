import { publicMetadata } from "@/lib/seo";
import { objectiveBySlug } from "@/lib/objectives";
import { ObjectivePage } from "@/components/objective-page";

export const metadata = publicMetadata({
  title: "Inglês para jovens e reforço escolar | Anderson Palafoz",
  description: "Aulas de inglês para jovens e reforço escolar com Anderson Palafoz, em Salvador e online: base sólida do A1 ao B2, com acompanhamento de perto. Experimental online gratuita.",
  path: "/objetivos/jovens-e-reforco-escolar",
});

export default function Page() {
  return <ObjectivePage objective={objectiveBySlug("jovens-e-reforco-escolar")} />;
}
