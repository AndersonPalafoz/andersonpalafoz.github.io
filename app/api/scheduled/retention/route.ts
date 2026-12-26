import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runRetentionJob } from "@/lib/retention-job";
import { sdk } from "@/server/_core/sdk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Job diário pode varrer várias categorias; teto generoso dentro do plano.
export const maxDuration = 60;

/**
 * Retenção LGPD agendada (lote 5). Vercel Cron (gratuito, 1x/dia) chama
 * GET com `Authorization: Bearer $CRON_SECRET` quando a variável existe no
 * projeto; sem CRON_SECRET configurado a rota falha fechada. O POST legado
 * Heartbeat/Manus continua aceito com a mesma autenticação do cleanup-trash.
 */
function hasValidCronSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function run() {
  try {
    const result = await runRetentionJob();
    console.log("[Retention Cron]", JSON.stringify(result.report));
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[Retention Cron Error]", error);
    return NextResponse.json(
      { error: "Erro interno ao executar a retenção.", timestamp: new Date().toISOString() },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  if (!hasValidCronSecret(request)) {
    return NextResponse.json({ error: "Acesso restrito ao cron agendado." }, { status: 403 });
  }
  return run();
}

export async function POST(request: Request) {
  if (hasValidCronSecret(request)) return run();
  try {
    const user = await sdk.authenticateRequest(request);
    if (!user.isCron || !user.taskUid) {
      return NextResponse.json(
        { error: "Acesso restrito a tarefas agendadas." },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json({ error: "Acesso restrito a tarefas agendadas." }, { status: 403 });
  }
  return run();
}
