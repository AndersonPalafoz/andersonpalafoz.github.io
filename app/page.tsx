import { HomepageExperience } from "@/components/homepage-experience";

export const metadata = {
  title: "Professor de Inglês em Salvador e Online | Anderson Palafoz",
  description: "Aulas de inglês do A1 ao B2 com professor licenciado pela UFBA: individual online, presencial em Salvador e turma online. Teste de nível e experimental gratuitos.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <HomepageExperience
      heroTitle="Inglês com estrutura, conversa e acompanhamento de perto."
      heroEyebrow="Anderson Palafoz · Professor de Inglês"
      heroSubtitle="Sou o Anderson, professor licenciado pela UFBA, em Salvador. Aulas do A1 ao B2 com material que eu mesmo escrevo: você fala inglês em toda aula."
    />
  );
}
