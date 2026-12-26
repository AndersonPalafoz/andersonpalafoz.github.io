import { publicMetadata } from "@/lib/seo";
import { objectiveBySlug } from "@/lib/objectives";
import { ObjectivePage } from "@/components/objective-page";

export const metadata = publicMetadata({
  title: "Inglês para jovens e reforço escolar | Anderson Palafoz",
  description: "Inglês para jovens e reforço escolar com Anderson Palafoz, em Salvador e online: conteúdo da escola organizado, fala em toda aula e base do básico ao intermediário, com o responsável acompanhando horários e progresso. Experimental online gratuita.",
  path: "/objetivos/jovens-e-reforco-escolar",
});

export default function Page() {
  return <ObjectivePage objective={objectiveBySlug("jovens-e-reforco-escolar")} />;
}
