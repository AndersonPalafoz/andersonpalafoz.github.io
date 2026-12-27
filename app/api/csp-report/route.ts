import { NextResponse } from "next/server";
import { readLimitedText } from "@/lib/api-body";
import { allowLimitedRequest, getRequestIp } from "@/lib/contact-rate-limit";

// Coleta de violações CSP: sem banco de relatórios, sem guardar IP cru
// (o rate limit grava só hash com HMAC) nem URL com query. Corpo lido em
// fluxo com teto de 8 KB e no máximo 60 relatórios/hora por IP: endpoint
// público não vira amplificador de log nem de memória.
const CSP_REPORT_MAX_BYTES = 8192;
const CSP_REPORT_MAX_PER_HOUR = 60;

export async function POST(request: Request) {
  try {
    const allowed = await allowLimitedRequest(
      "csp-report",
      getRequestIp(request.headers),
      CSP_REPORT_MAX_PER_HOUR,
    );
    if (!allowed) return new NextResponse(null, { status: 429 });
  } catch {
    // Rate limit indisponível (banco/segredo): relatório CSP é telemetria,
    // não pode derrubar a navegação; o teto de corpo abaixo continua.
  }

  const parsed = await readLimitedText(request, CSP_REPORT_MAX_BYTES);
  if (!parsed.ok) return new NextResponse(null, { status: parsed.status });
  try {
    const body = JSON.parse(parsed.text) as Record<string, unknown>;
    const report = (body["csp-report"] ?? body) as Record<string, unknown>;
    const pick = (key: string) =>
      typeof report[key] === "string" ? String(report[key]).split("?")[0].slice(0, 300) : undefined;
    console.warn("[csp-report]", JSON.stringify({
      directive: pick("effective-directive") ?? pick("violated-directive"),
      blocked: pick("blocked-uri"),
      document: pick("document-uri"),
      disposition: pick("disposition"),
    }));
  } catch { /* corpo inválido: ignora */ }
  return new NextResponse(null, { status: 204 });
}
