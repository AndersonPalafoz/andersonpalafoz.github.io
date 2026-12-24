import { NextResponse } from "next/server";

// Coleta de violações CSP: sem banco, sem guardar IP/URL com query.
// Só log estruturado (Vercel) para decidir o aperto da allowlist.
export async function POST(request: Request) {
  const text = await request.text().catch(() => "");
  if (text.length > 8192) return new NextResponse(null, { status: 413 });
  try {
    const body = JSON.parse(text) as Record<string, unknown>;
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
