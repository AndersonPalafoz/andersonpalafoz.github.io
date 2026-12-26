import { describe, expect, it } from "vitest";
import {
  andersonPersonSchema,
  englishLessonsServiceSchema,
  faqPageSchema,
  LATTES_URL,
  LINKEDIN_URL,
  publicMetadata,
} from "./seo";

describe("seo/schema público", () => {
  it("usa Lattes e LinkedIn verificáveis", () => {
    expect(LATTES_URL).toBe("http://lattes.cnpq.br/9659285158215541");
    expect(LINKEDIN_URL).toBe("https://www.linkedin.com/in/andersonpalafoz/");
    const person = andersonPersonSchema();
    expect(person.sameAs).toContain(LATTES_URL);
    expect(person.sameAs).toContain(LINKEDIN_URL);
    expect(person.alumniOf.name).toContain("UFBA");
    expect(JSON.stringify(person)).not.toContain("PROFICI");
  });

  it("Service mantém só os preços já publicados, sem avaliação inventada", () => {
    const service = englishLessonsServiceSchema({ name: "Aulas", description: "básico ao intermediário", path: "/salvador" });
    expect(service.makesOffer.map((offer) => offer.price)).toEqual(["75.00", "100.00", "450.00"]);
    expect(service.makesOffer.every((offer) => offer.priceCurrency === "BRL")).toBe(true);
    const serialized = JSON.stringify(service);
    expect(serialized).not.toContain("aggregateRating");
    expect(serialized).not.toContain("ratingValue");
    expect(serialized).not.toContain('"@type":"Review"');
  });

  it("FAQPage espelha perguntas e respostas exibidas", () => {
    const schema = faqPageSchema([{ question: "Onde?", answer: "Em Salvador e online." }]);
    expect(schema.mainEntity[0]).toMatchObject({
      "@type": "Question",
      name: "Onde?",
      acceptedAnswer: { "@type": "Answer", text: "Em Salvador e online." },
    });
  });

  it("publicMetadata marca página pública indexável com autor", () => {
    const metadata = publicMetadata({ title: "T", description: "D", path: "/faq" });
    expect(metadata.robots).toMatchObject({ index: true, follow: true });
    expect(metadata.authors).toMatchObject([{ name: "Anderson Palafoz" }]);
    expect(metadata.alternates?.canonical).toBe("/faq");
  });
});
