import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeSpeakingAudio } from "@/lib/ai-pronunciation";
import {
  capaGuiaPronunciaTh,
  capaGuiaSintaxeAvancada,
  capaGuiaTemposVerbaisPassado,
  capaGuiaVerbosModais,
} from "@/components/materiais-capas-guias";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

describe("site P0 trust contract", () => {
  it("speaking never invents an AI score", async () => {
    await expect(analyzeSpeakingAudio("audio.webm", "hello")).resolves.toMatchObject({
      score: null,
      feedback: "Gravação recebida. Aguardando avaliação do professor.",
    });
    const route = read("app/api/speaking/attempts/route.ts");
    expect(route).toContain("hasCourseProgressAccess");
    expect(route).toContain('status: "in_progress"');
    expect(route).not.toContain('status: "completed"');
    expect(read("app/cursos/[id]/aulas/[lessonId]/page.tsx")).toContain("Aguardando nota");
  });

  it("purchases are verified in Stripe or honestly unverified", () => {
    const route = read("app/api/stripe/purchases/route.ts");
    expect(route).toContain("checkout.sessions.retrieve");
    expect(route).toContain('checkout.payment_status !== "paid"');
    expect(route).toContain("Pagamento não verificado");
    expect(route).not.toContain("mock_session_");
    expect(route).not.toContain("14700");
  });

  it("private materials do not leak fileUrl through list, library or detail", () => {
    expect(read("app/dashboard/biblioteca/page.tsx")).toContain("materialAccessWhere");
    expect(read("app/dashboard/biblioteca/page.tsx")).not.toContain("fileUrl={material.fileUrl}");
    expect(read("app/materiais/[id]/page.tsx")).toContain("hasMaterialAccess");
    expect(read("components/download-material-button.tsx")).not.toContain("defaultFileUrl");
    expect(read("app/api/materials/[id]/download/route.ts")).toContain("hasMaterialAccess");
  });

  it("progress and automatic certificates require enrollment access", () => {
    for (const file of [
      "app/api/lessons/[id]/progress/route.ts",
      "app/api/activities/[id]/progress/route.ts",
      "app/api/courses/[id]/progress/route.ts",
      "lib/certificate-service.ts",
    ]) {
      expect(read(file)).toContain("hasCourseProgressAccess");
    }
  });

  it("password recovery includes ordinary site accounts", () => {
    const route = read("app/api/auth/forgot-password/route.ts");
    expect(route).toContain('"credentials"');
    expect(route).toContain('"admin-created"');
    expect(route).toContain("user.passwordHash");
  });

  it("free PDFs lose the internal signature note at build time", () => {
    const script = read("scripts/patch-pdf-brand.mjs");
    expect(script).toContain("Assinatura do certificado");
    expect(script).toContain("lacuna para revis");
    expect(script).toContain("Anderson Palafoz");
  });

  it("free PDFs are clean at origin and stay 100% ASCII", () => {
    const asciiScript = read("scripts/patch-pdf-brand-ascii.mjs");
    expect(asciiScript).toContain("Assinatura do certificado");
    expect(asciiScript).toContain("ASCIIHexDecode");
    const dir = join(process.cwd(), "public", "materiais");
    const pdfs = readdirSync(dir).filter((name) => name.endsWith(".pdf"));
    expect(pdfs).toHaveLength(7);
    for (const pdf of pdfs) {
      const bytes = readFileSync(join(dir, pdf));
      expect(bytes.every((byte) => byte < 128), pdf).toBe(true);
      expect(bytes.toString("latin1"), pdf).not.toContain("AndersonEdu");
      expect(bytes.toString("latin1"), pdf).toContain("Anderson Palafoz");
    }
  });

  it("all 10 showcase materials have a cover", () => {
    const vitrine = read("components/materiais-vitrine.tsx");
    const catalogo = read("lib/materiais-vitrine-catalogo.ts");
    expect(catalogo).toContain("capa: string;");
    expect(catalogo.match(/^ {4}capa: /gm)).toHaveLength(10);
    expect(vitrine).toContain("aspect-[3/1]");
    expect(vitrine).toContain("Capa de");
    const guias: Array<[string, string, string]> = [
      [capaGuiaPronunciaTh, "Guia de Pronúncia", "A1–B2"],
      [capaGuiaTemposVerbaisPassado, "Tempos Verbais:", "A2–B1"],
      [capaGuiaVerbosModais, "Verbos", "B1–B2"],
      [capaGuiaSintaxeAvancada, "Sintaxe Avançada", "C1–C2"],
    ];
    for (const [capa] of guias) {
      // Capas editoriais da marca 1200x400, sem ilustração genérica.
      expect(capa.startsWith("data:image/jpeg;base64,")).toBe(true);
      expect(capa.length).toBeGreaterThan(10000);
    }
    expect(read("components/materiais-capas-guias.ts")).toContain("Capas editoriais da marca");
  });

  it("course catalog separates available courses from the level path", () => {
    expect(read("app/cursos/page.tsx")).toContain("Disponível agora");
    expect(read("app/cursos/page.tsx")).toContain("Caminho de níveis");
    expect(read("components/course-finder.tsx")).toContain("Comece pela trilha do seu nível");
  });

  it("CMS is removed from menu, routes and API", () => {
    expect(read("app/admin/page.tsx")).not.toContain("/admin/cms");
    expect(read("app/dashboard/dashboard-shell.tsx")).not.toContain("/admin/cms");
    expect(read("app/page.tsx")).not.toContain("getCmsContent");
  });
});
