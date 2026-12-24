import { NextResponse } from "next/server";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { PILOT_MEDIA_FILES, parseSingleRange } from "@/lib/pilotos-midia-arquivos";

export const dynamic = "force-dynamic";

/**
 * Arquivo binário de mídia dos pilotos (molde não aprovado).
 *
 * Só professor/admin aprovado (`requireTeacherOrAdmin`, papel conferido
 * no banco): aluno e visitante recebem 403 e nenhum byte. Os arquivos
 * vivem em base64 server-only (`lib/pilotos-midia-binarios/`), fora de
 * `public/` — não há URL pública adivinhável. Suporta `Range` de faixa
 * única para o player avançar/retomar no celular. Cache privado curto,
 * sem compartilhamento entre usuários.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireTeacherOrAdmin();
  if (!session) {
    return NextResponse.json({ error: "Acesso restrito ao professor." }, { status: 403 });
  }
  const { id } = await params;
  const file = PILOT_MEDIA_FILES[id];
  if (!file) {
    return NextResponse.json({ error: "Arquivo de piloto não encontrado." }, { status: 404 });
  }

  const bytes = await file.load();
  const total = bytes.byteLength;
  const range = parseSingleRange(request.headers.get("range"), total);
  const headers = new Headers({
    "Content-Type": file.contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
    "Content-Disposition": `inline; filename="${file.fileName}"`,
    "X-Content-Type-Options": "nosniff",
  });

  if (range === "invalid") {
    headers.set("Content-Range", `bytes */${total}`);
    return new NextResponse(null, { status: 416, headers });
  }
  if (range) {
    const slice = bytes.subarray(range.start, range.end + 1);
    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${total}`);
    headers.set("Content-Length", String(slice.byteLength));
    return new NextResponse(new Uint8Array(slice), { status: 206, headers });
  }
  headers.set("Content-Length", String(total));
  return new NextResponse(new Uint8Array(bytes), { status: 200, headers });
}
