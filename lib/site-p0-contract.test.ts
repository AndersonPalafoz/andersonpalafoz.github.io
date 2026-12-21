import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeSpeakingAudio } from "@/lib/ai-pronunciation";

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

  it("empty course catalog is presented as formats and tracks", () => {
    expect(read("app/cursos/page.tsx")).toContain('"Formatos e trilhas"');
    expect(read("components/course-finder.tsx")).toContain("Comece pela trilha do seu nível");
  });

  it("CMS brand editor is disabled", () => {
    expect(read("app/admin/cms/page.tsx")).not.toContain("BrandEditor");
    expect(read("app/api/admin/cms/route.ts")).toContain("Editor de marca desativado");
    expect(read("app/admin/page.tsx")).not.toContain("CMS e marca");
  });
});
