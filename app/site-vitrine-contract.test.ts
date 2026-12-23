import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

describe("vitrine pública sem promessa vazia", () => {
  it("home sem valores e trilhas A1-B2 em cursos, preços nas páginas próprias", () => {
    expect(read("components/homepage-offer-strip.tsx")).not.toContain("R$");
    expect(read("components/homepage-hero.tsx")).not.toContain("R$");
    expect(read("app/planos/page.tsx")).toContain("R$ 75");
    expect(read("app/planos/page.tsx")).toContain("R$ 450");
    expect(read("components/homepage-offer-strip.tsx")).toContain("2 aulas por semana");
    expect(read("components/course-type-legend.tsx")).toContain("2 aulas por semana");
    expect(read("components/homepage-offer-strip.tsx")).not.toContain("frequência confirmados");
    expect(read("components/course-type-legend.tsx")).not.toContain("frequência confirmados");
    expect(read("app/cursos/page.tsx")).toContain("Do A1 ao B2, um passo de cada vez");
    expect(read("components/course-finder.tsx")).not.toContain("Ainda não há cursos publicados");
  });

  it("não oferece cadastro público de professor", () => {
    const cadastro = read("app/cadastro/page.tsx");
    expect(cadastro).toContain("Crie sua conta de aluno");
    expect(cadastro).not.toContain('<option value="professor">');
  });

  it("explica certificado, pagamento e remarcação com as regras aprovadas", () => {
    const faq = read("app/faq/page.tsx");
    expect(faq).toContain("não é certificação oficial");
    expect(faq).toContain("2 aulas por semana");
    expect(faq).toContain("mensalidade vence no dia 10");
    expect(faq).toContain("5 dias de carência");
    expect(faq).toContain("pelo menos 24 horas");
    expect(read("app/termos/page.tsx")).toContain("Termos e condições");
  });

  it("sobre fala de Linguística Aplicada/autoetnografia, sem letramento étnico-racial nem nomes das filhas/jogos", () => {
    const sobre = read("app/sobre/page.tsx");
    const home = read("components/homepage-experience.tsx");
    expect(sobre).toContain("Linguística Aplicada e Autoetnografia");
    expect(sobre).toContain("Idiomas sem Fronteiras (IsF)");
    expect(sobre).toContain("identidade cristã");
    expect(sobre).toContain("sem proselitismo");
    expect(sobre.toLowerCase()).not.toContain("letramento étnico-racial");
    expect(sobre.toLowerCase()).not.toContain("representatividade étnico-racial");
    for (const texto of [sobre, home]) {
      expect(texto).not.toContain("Luna");
      expect(texto).not.toContain("Thalita");
      expect(texto).not.toContain("Bienal");
    }
    expect(home).not.toContain("pai de duas meninas pequenas");
    // Versículo do rodapé mantido por decisão do Anderson.
    expect(read("components/footer.tsx")).toContain("Colossenses 3:23");
  });

  it("termos cobrem validade, cancelamento, reajuste, menor e entrega do PDF", () => {
    const termos = read("app/termos/page.tsx");
    expect(termos).toContain("Validade dos pacotes");
    expect(termos).toContain("6 meses");
    expect(termos).toContain("Cancelamento e reembolso");
    expect(termos).toContain("direito de arrependimento em até 7 dias");
    expect(termos).toContain("Reajuste de preços");
    expect(termos).toContain("aviso de pelo menos 30 dias");
    expect(termos).toContain("Alunos menores de idade");
    expect(termos).toContain("responsável legal");
    expect(termos).toContain("em até 1 dia útil");
    expect(read("app/faq/page.tsx")).toContain("em até 1 dia útil");
  });

  it("home enxuta em 5 blocos, com capas reais sem base64 no cliente", () => {
    const experience = read("components/homepage-experience.tsx");
    const hero = read("components/homepage-hero.tsx");
    const highlights = read("components/homepage-content-highlights.tsx");
    const page = read("app/page.tsx");
    // Bloco 1: hero com experimental + planos + teste de nível (sem "Ver cursos").
    expect(hero).toContain("Agende uma aula experimental gratuita");
    expect(hero).toContain("Ver planos");
    expect(hero).not.toContain("R$");
    expect(hero).toContain("Faça o teste gratuito");
    expect(hero).not.toContain("Ver cursos");
    expect(hero).toContain("<HomepageCredibilityStrip />");
    // Bloco 3 fundido e bloco 5 sem repetir a duração da experimental.
    expect(experience).toContain("Como é a aula");
    expect(experience.match(/30 minutos/g)).toHaveLength(1);
    expect(experience).not.toContain("rounded-[2rem]");
    // Bloco 4: capas reais importadas só no servidor e passadas como props;
    // o componente cliente nunca importa os base64.
    expect(page).toContain("MATERIAL_COVER_URLS.guiaSobrevivencia");
    expect(page).not.toContain("materiais-capas");
    expect(page).toContain("covers={covers}");
    expect(highlights).not.toContain("materiais-capas");
    expect(highlights).not.toContain("data:image");
  });

  it("login sem monograma inventado nem main aninhado; globals no raio curto", () => {
    const login = read("app/login/page.tsx");
    expect(login).toContain("Anderson Palafoz");
    expect(login).toContain("<h1");
    expect(login).not.toContain("<main");
    const globals = read("app/globals.css");
    expect(globals).not.toContain(".public-hero::after");
    expect(globals).toContain("font-size: 1rem");
    expect(globals).toContain("--shadow-soft: 6px 6px 0 rgba(0, 0, 0, 0.45)");
  });
});
