import { NextResponse } from "next/server";
import { requireApprovedUser } from "@/lib/admin-auth";
import { bumpSessionVersion } from "@/lib/session-version";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";

export const dynamic = "force-dynamic";

/** Encerra todas as sessões da própria conta, inclusive a atual. */
export async function POST() {
  const auth = await requireApprovedUser();
  if (!auth) return NextResponse.json({ error: "Não autenticado." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  if (!(await allowLimitedRequest("user-session-revoke", String(auth.user.id), 5))) {
    return NextResponse.json({ error: "Muitas tentativas. Aguarde e tente novamente." }, { status: 429, headers: { "Cache-Control": "private, no-store" } });
  }
  await bumpSessionVersion(auth.user.id);
  return NextResponse.json({ ok: true, message: "Todas as sessões foram encerradas. Entre novamente." }, { headers: { "Cache-Control": "private, no-store" } });
}
