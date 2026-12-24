import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import {
  isLearningImageReady,
  validateLearningImage,
  type LearningImage,
} from "@/lib/learning-image";
import { LEARNING_IMAGE_PILOT, pilotImagesBySurface } from "@/lib/learning-image-pilot";

const base: LearningImage = { ...LEARNING_IMAGE_PILOT[0] };

describe("contrato LearningImage", () => {
  it("piloto cobre TH, Guia de Sobrevivência e sessão A1", () => {
    expect(pilotImagesBySurface("th")).toHaveLength(1);
    expect(pilotImagesBySurface("sobrevivencia")).toHaveLength(6);
    expect(pilotImagesBySurface("sessao-a1")).toHaveLength(4);
    expect(LEARNING_IMAGE_PILOT).toHaveLength(11);
  });

  it("toda imagem do piloto está pronta: porquê, tarefa, alt, fonte e licença", () => {
    for (const image of LEARNING_IMAGE_PILOT) {
      expect(validateLearningImage(image), image.id).toEqual([]);
      expect(isLearningImageReady(image), image.id).toBe(true);
      expect(image.why.length, image.id).toBeGreaterThan(30);
      expect(image.taskPrompt.length, image.id).toBeGreaterThan(10);
      expect(image.alt.length, image.id).toBeGreaterThan(20);
      expect(image.longDescription.length, image.id).toBeGreaterThan(20);
      // Diagrama próprio: licença own-work e fonte = arquivo no site.
      expect(image.license, image.id).toBe("own-work");
      expect(image.sourceUrl, image.id).toBe(image.src);
    }
  });

  it("arquivos do piloto existem, são SVG leve para o A14 (<=60 KB)", () => {
    for (const image of LEARNING_IMAGE_PILOT) {
      const file = resolve(process.cwd(), "public", image.src!.replace(/^\//, ""));
      expect(existsSync(file), image.id).toBe(true);
      expect(statSync(file).size, image.id).toBeLessThanOrEqual(60 * 1024);
      const svg = readFileSync(file, "utf8");
      expect(svg, image.id).toContain('viewBox="0 0 720 450"');
      // Sem referência externa: nada de custo/cadastro/licença de terceiro.
      expect(svg.replace("http://www.w3.org/2000/svg", ""), image.id).not.toMatch(/https?:\/\//);
    }
  });

  it("sem porquê, tarefa, alt ou licença não fica pronta", () => {
    expect(validateLearningImage({ ...base, why: "" }).join(" ")).toContain("why");
    expect(validateLearningImage({ ...base, taskPrompt: "" }).join(" ")).toContain("taskPrompt");
    expect(validateLearningImage({ ...base, alt: "" }).join(" ")).toContain("alt");
    expect(validateLearningImage({ ...base, license: null }).join(" ")).toContain("license");
    expect(validateLearningImage({ ...base, sourceUrl: "" }).join(" ")).toContain("sourceUrl");
    expect(validateLearningImage({ ...base, checkedAt: "" }).join(" ")).toContain("checkedAt");
  });

  it("licença externa é lista de permissão: CC0/PDM/CC BY passam, resto barra", () => {
    const ccBy: LearningImage = {
      ...base,
      license: "CC-BY-4.0",
      licenseVersion: "4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Exemplo.jpg",
    };
    expect(validateLearningImage(ccBy)).toEqual([]);
    expect(
      validateLearningImage({ ...ccBy, license: "CC0-1.0" }),
    ).toEqual([]);
    expect(
      validateLearningImage({ ...ccBy, license: "PDM-1.0" }),
    ).toEqual([]);
    expect(validateLearningImage({ ...ccBy, licenseUrl: null }).join(" ")).toContain("licenseUrl");
    // Fora da lista permitida: NC, ND, BY-SA (share-alike sem aprovação),
    // proprietária e licença de plataforma não passam pelo validador.
    for (const license of [
      "CC-BY-NC-4.0",
      "CC-BY-ND-4.0",
      "CC-BY-SA-4.0",
      "proprietaria",
      "Pixabay Content License",
    ]) {
      expect(
        validateLearningImage({ ...ccBy, license }).join(" "),
        license,
      ).toContain("fora da lista permitida");
    }
  });

  it("placeholder honesto não publica como final nem inventa licença", () => {
    const placeholder: LearningImage = {
      ...base,
      status: "placeholder",
      src: null,
      license: null,
      licenseVersion: null,
      licenseUrl: null,
    };
    const problems = validateLearningImage(placeholder);
    expect(problems.join(" ")).toContain("placeholder honesto");
    expect(isLearningImageReady(placeholder)).toBe(false);
  });

  it("decorativa exige alt vazio", () => {
    expect(validateLearningImage({ ...base, decorative: true }).join(" ")).toContain('alt=""');
  });
});

describe("componente LearningImage (A14, zoom, fonte e toque)", () => {
  const component = readFileSync(
    resolve(process.cwd(), "components/learning-image.tsx"),
    "utf8",
  );

  it("responsivo sem cortar a informação e sem empurrar o texto", () => {
    expect(component).toContain("object-contain");
    expect(component).toContain("w-full max-w-full");
    expect(component).toContain("width={image.width}");
    expect(component).toContain("height={image.height}");
    expect(component).toContain('loading="lazy"');
    expect(component).not.toContain("object-cover");
  });

  it("zoom por toque com fechar, Esc, foco de volta e alvos de 44px", () => {
    expect(component).toContain('role="dialog"');
    expect(component).toContain('aria-modal="true"');
    expect(component).toContain('"Escape"');
    expect(component).toContain("openButtonRef.current?.focus()");
    expect(component).toContain("min-h-11");
    expect(component).toContain("min-w-11");
    expect(component).not.toMatch(/min-h-(?:[0-9]|10)\b/);
  });

  it("texto funcional nunca abaixo de 16px (sem text-xs/sm)", () => {
    expect(component).not.toContain("text-xs");
    expect(component).not.toContain("text-sm");
    expect(component).toContain("text-base");
  });

  it("legenda-tarefa, descrição longa, crédito, fonte e licença visíveis", () => {
    expect(component).toContain("image.caption");
    expect(component).toContain("image.taskPrompt");
    expect(component).toContain("image.longDescription");
    expect(component).toContain("image.credit");
    expect(component).toContain("image.sourceUrl");
    expect(component).toContain("obra própria");
    expect(component).toContain("a verificar");
  });

  it("piloto ligado nas páginas certas, sem rota nova", () => {
    const materiais = readFileSync(resolve(process.cwd(), "app/materiais/page.tsx"), "utf8");
    const comecar = readFileSync(
      resolve(process.cwd(), "app/objetivos/comecar-do-zero/page.tsx"),
      "utf8",
    );
    expect(materiais).toContain('<LearningImagePilot surfaces={["th", "sobrevivencia"]} />');
    expect(comecar).toContain('<LearningImagePilot surfaces={["sessao-a1"]} />');
  });
});
