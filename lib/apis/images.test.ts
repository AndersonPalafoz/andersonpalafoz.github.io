import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseOpenverse, parsePixabay } from "./images";
import { parseGutendex, parseOpenLibrary } from "./books";

const openverseItem = {
  title: "Airport sign",
  url: "https://images.example.org/airport.jpg",
  foreign_landing_url: "https://commons.example.org/wiki/File:Airport.jpg",
  creator: "Maria Exemplo",
  license: "by",
  license_url: "https://creativecommons.org/licenses/by/4.0/",
  attribution: '"Airport sign" by Maria Exemplo is licensed under CC BY 4.0.',
};

describe("Openverse: só CC0/PDM/CC BY com registro completo", () => {
  it("item completo passa com checkedAt e sem why (candidata de revisão)", () => {
    const [image] = parseOpenverse({ results: [openverseItem] }, "2026-12-23");
    expect(image.provider).toBe("openverse");
    expect(image.license).toBe("BY");
    expect(image.pageUrl).toContain("commons.example.org");
    expect(image.licenseUrl).toContain("creativecommons.org");
    expect(image.checkedAt).toBe("2026-12-23");
    expect(image.why).toBeUndefined();
    expect(image.reviewOnly).toBeUndefined();
  });

  it("BY-SA, NC e ND são descartadas", () => {
    for (const license of ["by-sa", "by-nc", "by-nd", "by-nc-sa"]) {
      expect(
        parseOpenverse({ results: [{ ...openverseItem, license }] }),
        license,
      ).toEqual([]);
    }
    for (const license of ["cc0", "pdm"]) {
      expect(
        parseOpenverse({ results: [{ ...openverseItem, license }] }),
        license,
      ).toHaveLength(1);
    }
  });

  it("sem página da obra, sem URL da licença ou sem autor: descarta", () => {
    expect(parseOpenverse({
      results: [{ ...openverseItem, foreign_landing_url: undefined }],
    })).toEqual([]);
    expect(parseOpenverse({
      results: [{ ...openverseItem, license_url: undefined }],
    })).toEqual([]);
    expect(parseOpenverse({
      results: [{ ...openverseItem, creator: "" }],
    })).toEqual([]);
    expect(parseOpenverse({
      results: [{ ...openverseItem, attribution: "" }],
    })).toEqual([]);
  });
});

describe("Pixabay: só candidata de revisão, sem autor inventado", () => {
  const hit = {
    largeImageURL: "https://cdn.example.org/photo.jpg",
    user: "fotografo-exemplo",
    pageURL: "https://pixabay.example.org/photos/1/",
    tags: "airport, sign",
  };

  it("item completo vira candidata reviewOnly com checkedAt", () => {
    const [image] = parsePixabay({ hits: [hit] }, "2026-12-23");
    expect(image.provider).toBe("pixabay");
    expect(image.reviewOnly).toBe(true);
    expect(image.creator).toBe("fotografo-exemplo");
    expect(image.pageUrl).toContain("pixabay.example.org");
    expect(image.checkedAt).toBe("2026-12-23");
  });

  it("sem user real ou sem pageURL: descarta", () => {
    expect(parsePixabay({ hits: [{ ...hit, user: "" }] })).toEqual([]);
    expect(parsePixabay({ hits: [{ ...hit, user: undefined }] })).toEqual([]);
    expect(parsePixabay({ hits: [{ ...hit, pageURL: undefined }] })).toEqual([]);
  });

  it("rota de imagens filtra reviewOnly e componente não renderiza candidata", () => {
    const route = readFileSync(
      resolve(process.cwd(), "app/api/apis/images/route.ts"), "utf8");
    expect(route).toContain("!image.reviewOnly");
    const component = readFileSync(
      resolve(process.cwd(), "components/apis/licensed-image.tsx"), "utf8");
    expect(component).toContain("image.reviewOnly");
    expect(component).toContain("image.why");
    expect(component).toContain("image.pageUrl");
  });
});

describe("Livros: capa não é servida (zero-risco)", () => {
  it("Gutendex e Open Library devolvem crédito sem coverUrl", () => {
    const [gutenberg] = parseGutendex({
      results: [{
        title: "Pride and Prejudice",
        authors: [{ name: "Jane Austen" }],
        formats: {
          "image/jpeg": "https://www.gutenberg.org/cache/epub/1342/pg1342.cover.medium.jpg",
          "text/html": "https://www.gutenberg.org/ebooks/1342",
        },
      }],
    });
    expect(gutenberg.title).toContain("Pride");
    expect(gutenberg.source).toContain("Project Gutenberg");
    expect(gutenberg).not.toHaveProperty("coverUrl");

    const [openLibrary] = parseOpenLibrary({
      docs: [{
        title: "Pride and Prejudice",
        author_name: ["Jane Austen"],
        first_publish_year: 1813,
        cover_i: 12345,
        key: "/works/OL66554W",
      }],
    });
    expect(openLibrary.year).toBe(1813);
    expect(openLibrary.credit).toContain("Open Library");
    expect(openLibrary).not.toHaveProperty("coverUrl");
  });
});

describe("Registro de mídia no repo", () => {
  it("docs/midia-registro.md traz regra do PR e fontes com gate", () => {
    const doc = readFileSync(
      resolve(process.cwd(), "docs/midia-registro.md"), "utf8");
    for (const trecho of [
      "mesmo PR",
      "own-work",
      "Openverse",
      "Pixabay",
      "reviewOnly",
      "BY-SA",
      "Pexels",
      "Freesound",
      "Wikimedia",
      "Mixkit",
    ]) {
      expect(doc, trecho).toContain(trecho);
    }
  });
});
