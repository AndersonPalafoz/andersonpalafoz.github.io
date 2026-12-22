import { publicMetadata } from "@/lib/seo";
import { objectiveBySlug } from "@/lib/objectives";
import { ObjectivePage } from "@/components/objective-page";

export const metadata = publicMetadata({
  title: "Inglês do zero, do A1 ao B2 | Anderson Palafoz",
  description: "Comece inglês do zero com Anderson Palafoz, em Salvador e online: fundamentos organizados nível a nível, do A1 ao B2, com material digital incluído. Experimental online gratuita.",
  path: "/objetivos/comecar-do-zero",
});

export default function Page() {
  return <ObjectivePage objective={objectiveBySlug("comecar-do-zero")} />;
}
