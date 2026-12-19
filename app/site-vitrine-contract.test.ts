import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

describe("vitrine pública sem promessa vazia", () => {
  it("mostra preços na home e trilhas A1-B2 em cursos", () => {
    expect(read("components/homepage-offer-strip.tsx")).toContain("R$ 75/hora");
    expect(read("components/homepage-offer-strip.tsx")).toContain("R$ 450/mês");
    expect(read("app/cursos/page.tsx")).toContain("Do A1 ao B2, um passo de cada vez");
    expect(read("components/course-finder.tsx")).not.toContain("Ainda não há cursos publicados");
  });

  it("não oferece cadastro público de professor", () => {
    const cadastro = read("app/cadastro/page.tsx");
    expect(cadastro).toContain("Crie sua conta de aluno");
    expect(cadastro).not.toContain('<option value="professor">');
  });

  it("explica certificado, pagamento e remarcação sem inventar condições", () => {
    const faq = read("app/faq/page.tsx");
    expect(faq).toContain("Não é certificação oficial");
    expect(faq).toContain("confirmadas antes da matrícula");
    expect(read("app/termos/page.tsx")).toContain("Termos e condições");
  });
});
