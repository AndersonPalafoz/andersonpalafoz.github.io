import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("integração dos pilotos de medalhas", () => {
  it("concede nos fluxos de aula e speaking pelo avaliador central", () => {
    const lessonRoute = read("app/api/lessons/[id]/progress/route.ts");
    const speakingRoute = read("app/api/speaking/attempts/route.ts");
    const triggers = read("lib/medal-triggers.ts");
    expect(lessonRoute).toContain("awardEligibleMedals");
    expect(speakingRoute).toContain("awardEligibleMedals");
    for (const code of ["primeiro-passo", "trilha-iniciada", "voz-em-pratica"]) {
      expect(triggers).toContain(`"${code}"`);
    }
  });

  it("exige justificativa nas concessões manuais", () => {
    const adminRoute = read("app/api/admin/medals/route.ts");
    expect(adminRoute).toContain("notes.length < 8");
    expect(adminRoute).toContain("justificativa");
  });

  it("permite criação administrativa com código validado e sem duplicidade", () => {
    const adminRoute = read("app/api/admin/medals/route.ts");
    expect(adminRoute).toContain('body.action === "create"');
    expect(adminRoute).toContain("^[a-z0-9]+(?:-[a-z0-9]+)*$");
    expect(adminRoute).toContain("Já existe uma medalha com este código.");
    expect(adminRoute).toContain('db.insert(medalsCatalog).values');
  });

  it("oferece concessão em lote com deduplicação e contagem de resultados", () => {
    const adminRoute = read("app/api/admin/medals/route.ts");
    expect(adminRoute).toContain('body.action === "grant-batch"');
    expect(adminRoute).toContain("new Set<number>(body.userIds");
    expect(adminRoute).toContain("awarded");
  });

  it("mantém o catálogo institucional consistente entre a administração e a galeria do aluno", () => {
    const adminRoute = read("app/api/admin/medals/route.ts");
    const studentRoute = read("app/api/user/medals/route.ts");
    const gallery = read("components/profile-medals-gallery.tsx");

    expect(adminRoute).toContain("requireAdmin");
    expect(studentRoute).toContain("PILOT_MEDALS.filter");
    expect(studentRoute).toContain("grantsByCode");
    expect(studentRoute).toContain("grantType: grant?.grantType");
    expect(gallery).toContain("Reconhecimentos de aprendizagem");
    expect(gallery).toContain("Filtros da galeria de medalhas");
    expect(gallery).toContain("Registro do professor");
  });

  it("monta o alerta imediato de concessões no dashboard do aluno", () => {
    const dashboard = read("app/dashboard/page.tsx");
    const alert = read("components/medal-notification-alert.tsx");

    expect(dashboard).toContain("<MedalNotificationAlert />");
    expect(alert).toContain("/api/notifications");
    expect(alert).toContain("getNewUnreadMedalNotifications");
    expect(alert).toContain("aria-live=\"polite\"");
  });
});

describe("gatilhos e celebração (correção 24/12)", () => {
  it("liga Voz Confiante e Escuta em Prática por atividades distintas", () => {
    const speakingRoute = read("app/api/speaking/attempts/route.ts");
    const activityRoute = read("app/api/activities/[id]/progress/route.ts");
    const counts = read("lib/medal-counts.ts");
    const triggers = read("lib/medal-triggers.ts");
    expect(speakingRoute).toContain("awardEligibleMedals");
    expect(activityRoute).toContain("awardEligibleMedals");
    expect(activityRoute).toContain("awardedMedals");
    expect(counts).toContain("selectDistinct");
    expect(triggers).toContain('"voz-confiante": 3');
    expect(triggers).toContain('"escuta-em-pratica": 3');
  });

  it("writing e reading também celebram medalha no evento", () => {
    expect(read("app/api/writing/attempts/route.ts")).toContain("awardEligibleMedals");
    expect(read("app/api/activities/[id]/reading/route.ts")).toContain("awardEligibleMedals");
    expect(read("app/api/user/medals/route.ts")).toContain("newlyAwarded");
  });

  it("celebra na tela da aula e reduz o polling", () => {
    const lessonPage = read("app/cursos/[id]/aulas/[lessonId]/page.tsx");
    const alert = read("components/medal-notification-alert.tsx");
    expect(lessonPage).toContain("medalCelebrationMessage(payload)");
    expect(alert).toContain("60_000");
  });

  it("galeria em pt-BR, 16px, progresso e sem galeria morta", () => {
    const gallery = read("components/profile-medals-gallery.tsx");
    expect(gallery).toContain("medalCategoryLabel");
    expect(gallery).toContain('role="progressbar"');
    expect(gallery).not.toContain("text-xs");
    expect(() => read("components/expanded-medals-gallery.tsx")).toThrow();
  });
});
