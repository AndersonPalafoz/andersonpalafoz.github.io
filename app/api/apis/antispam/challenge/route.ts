import { NextResponse } from "next/server";
import { createChallenge } from "@/lib/apis/antispam";
import { rateLimited } from "@/lib/apis/rate-limit";

/** Desafio anti-spam: sem cookie, sem dado pessoal, validade de 10 min. */
export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (ip && rateLimited({ ip, route: "antispam", limit: 30 })) {
    return NextResponse.json({ error: "Espere um minuto e tente de novo." },
      { status: 429 });
  }
  try {
    return NextResponse.json(createChallenge(),
      { headers: { "Cache-Control": "no-store" } });
  } catch {
    // Segredo não configurado: formulário segue com honeypot+tempo.
    return NextResponse.json({ error: "anti-spam-indisponivel" }, { status: 503 });
  }
}
