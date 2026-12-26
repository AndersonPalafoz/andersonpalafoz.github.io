import { describe, expect, it } from "vitest";
import { assessForumRisk, escapeLike, maskEmail } from "./forum-safety";

describe("segurança do fórum", () => {
  it("detecta telefone, contato externo e possível menor", () => {
    expect(assessForumRisk("me chama no whatsapp 71 99999-0000")?.level).toBe("alto");
    expect(assessForumRisk("tenho 12 anos, manda foto")?.reasons.join(" ")).toContain("menor");
    expect(assessForumRisk("How do I use the present simple?")).toBeNull();
  });
  it("mascara e-mail e escapa curingas de busca", () => {
    expect(maskEmail("aluno.exemplo@gmail.com")).toBe("al•••@gmail.com");
    expect(escapeLike("50%_x")).toBe("50\\%\\_x");
  });
});
