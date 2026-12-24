import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { eq } from "drizzle-orm";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireApprovedUser } from "@/lib/admin-auth";
import { medalsCatalog, userMedals } from "@/drizzle/schema";
import { getPilotMedal, PILOT_MEDALS } from "@/lib/medal-pilot-catalog";
import { medalProgressFor } from "@/lib/medal-progress";
import { loadMedalCounts } from "@/lib/medal-counts";
import { awardEligibleMedals } from "@/lib/medal-evaluate";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const user = auth.user;

  const [storedCatalog, counts] = await Promise.all([
    db.select({
      id: medalsCatalog.id,
      code: medalsCatalog.code,
      title: medalsCatalog.title,
      description: medalsCatalog.description,
      icon: medalsCatalog.icon,
      category: medalsCatalog.category,
      requirement: medalsCatalog.requirement,
    }).from(medalsCatalog),
    loadMedalCounts(user.id),
  ]);

  // Concessão retroativa idempotente: medalha automática nova que o aluno já
  // merecia aparece conquistada ao abrir a galeria, sem esperar novo evento.
  const newlyAwarded = await awardEligibleMedals(user.id, counts);

  const grants = await db.select({ medalCode: userMedals.medalCode, awardedAt: userMedals.createdAt, grantType: userMedals.grantType, notes: userMedals.notes })
    .from(userMedals)
    .where(eq(userMedals.userId, user.id));

  const storedCodes = new Set(storedCatalog.map((medal) => medal.code));
  const grantsByCode = new Map(grants.map((grant) => [grant.medalCode, grant]));
  const catalog = [
    // Linha do banco manda no texto; tier/trigger/habilidade vêm do catálogo
    // do código (taxonomia única), sem exigir migração para exibir.
    ...storedCatalog.map((medal) => {
      const pilot = getPilotMedal(medal.code);
      return { ...medal, tier: pilot?.tier ?? null, trigger: pilot?.trigger ?? null, skill: pilot?.skill ?? null };
    }),
    ...PILOT_MEDALS.filter((medal) => !storedCodes.has(medal.code)).map((medal) => ({ ...medal, id: -1 })),
  ].sort((a, b) => a.category.localeCompare(b.category, "pt-BR") || a.title.localeCompare(b.title, "pt-BR"));

  return NextResponse.json({
    newlyAwarded,
    medals: catalog.map((medal) => {
      const grant = grantsByCode.get(medal.code);
      return {
        ...medal,
        awardedAt: grant?.awardedAt ?? null,
        grantType: grant?.grantType ?? null,
        notes: grant?.notes ?? null,
        unlocked: Boolean(grant),
        progress: medalProgressFor(medal.code, counts),
      };
    }),
  }, { headers: { "Cache-Control": "no-store" } });
}
