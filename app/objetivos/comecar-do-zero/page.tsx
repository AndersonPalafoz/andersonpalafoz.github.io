import { publicMetadata } from "@/lib/seo";
import { objectiveBySlug } from "@/lib/objectives";
import { ObjectivePage } from "@/components/objective-page";
import { LearningImagePilot } from "@/components/learning-image-pilot";

export const metadata = publicMetadata({
  title: "Inglês do zero, do básico ao intermediário | Anderson Palafoz",
  description: "Comece inglês do zero — ou retome depois de anos — com Anderson Palafoz, em Salvador e online: frases do dia a dia desde o A1, nível a nível até o B2, material digital incluído e sem promessa de prazo. Experimental online gratuita.",
  path: "/objetivos/comecar-do-zero",
});

export default function Page() {
  return (
    <>
      <ObjectivePage objective={objectiveBySlug("comecar-do-zero")} />
      <LearningImagePilot surfaces={["sessao-a1"]} />
    </>
  );
}
