import { publicMetadata } from "@/lib/seo";
import { objectiveBySlug } from "@/lib/objectives";
import { ObjectivePage } from "@/components/objective-page";

export const metadata = publicMetadata({
  title: "Inglês para trabalho e entrevista | Anderson Palafoz",
  description: "Inglês para trabalho e entrevista com Anderson Palafoz, professor licenciado pela UFBA em Salvador e online: apresentar-se, responder numa entrevista, participar de reuniões e escrever mensagens, do básico ao intermediário. Experimental online gratuita.",
  path: "/objetivos/trabalho-e-entrevista",
});

export default function Page() {
  return <ObjectivePage objective={objectiveBySlug("trabalho-e-entrevista")} />;
}
