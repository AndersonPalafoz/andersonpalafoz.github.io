import { NextRequest, NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { checkWithLanguageTool, isLanguageToolEnabled } from "@/lib/languagetool";

/**
 * Revisão automática opcional (LanguageTool): desligada por padrão.
 * Mesmo ligada no servidor, só roda com consentimento explícito do aluno
 * neste envio (`consent: true`) — texto pessoal nunca sai sem opt-in.
 */
export async function GET() {
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  return NextResponse.json({ enabled: isLanguageToolEnabled() });
}

export async function POST(request: NextRequest) {
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Conta aguardando aprovação." }, { status: 403 });
  if (!(await allowLimitedRequest("languagetool-user", String(auth.user.id), 10))) {
    return NextResponse.json({ error: "Muitas solicitações em pouco tempo." }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  if (body?.consent !== true) {
    return NextResponse.json(
      { error: "Confirme o envio do trecho para a revisão automática externa (opt-in)." },
      { status: 400 },
    );
  }
  const text = typeof body?.text === "string" ? body.text : "";
  const result = await checkWithLanguageTool(text);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 503 });
  return NextResponse.json({ hints: result.hints });
}
