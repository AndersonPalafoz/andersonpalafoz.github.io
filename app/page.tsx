import { HomepageExperience } from "@/components/homepage-experience";
import { publicMetadata } from "@/lib/seo";

export const metadata = publicMetadata({
  title: "Professor de Inglês em Salvador e Online | Anderson Palafoz",
  description: "Aulas de inglês do básico ao intermediário com professor licenciado pela UFBA: individual online, presencial em Salvador e turma online. Teste de nível e experimental gratuitos.",
  path: "/",
});

export default function HomePage() {
  return (
    <HomepageExperience
      heroTitle="Inglês com estrutura, conversa e acompanhamento de perto."
      heroEyebrow="Anderson Palafoz · Professor de Inglês"
      heroSubtitle="Sou o Anderson, professor licenciado pela UFBA, em Salvador. Aulas do básico ao intermediário com material que eu mesmo escrevo: você fala inglês em toda aula."
    />
  );
}
