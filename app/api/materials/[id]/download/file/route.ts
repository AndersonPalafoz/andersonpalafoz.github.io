import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { materials } from "@/drizzle/schema";
import { verifyMaterialDownloadToken } from "@/lib/material-download-token";
import {
  capResponseBody,
  fetchMaterialRemote,
  fetchPublicMaterialPdf,
  isAllowedMaterialRemoteUrl,
  MATERIAL_PROXY_MAX_BYTES,
  parsePublicMaterialPdfPath,
  safeMaterialContentType,
} from "@/lib/material-download";
import { createSignedCourseMediaUrl, parseCourseMediaRef } from "@/lib/course-media-storage";

export const dynamic = "force-dynamic";

/**
 * Proxy do arquivo do material: só com token assinado e curto, emitido pela
 * rota de download depois da checagem de acesso (ou pela prévia da página
 * do material, também após a checagem). A URL crua da origem (Drive,
 * Supabase) nunca aparece para o aluno.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const materialId = Number((await params).id);
  if (!Number.isInteger(materialId) || materialId <= 0) {
    return NextResponse.json({ error: "Material inválido." }, { status: 400 });
  }
  const token = new URL(request.url).searchParams.get("token");
  const tokenPayload = verifyMaterialDownloadToken(token, materialId);
  if (!tokenPayload) {
    return NextResponse.json(
      { error: "Link de download expirado. Volte ao material e baixe novamente." },
      { status: 403 },
    );
  }

  const material = await db.query.materials.findFirst({
    where: eq(materials.id, materialId),
    columns: { id: true, title: true, fileUrl: true, deletedAt: true },
  });
  if (!material || material.deletedAt || !material.fileUrl) {
    return NextResponse.json({ error: "Arquivo ainda não disponível para este material." }, { status: 404 });
  }
  // Mídia de curso no bucket privado (Gramática A2): o token acima já
  // provou a checagem de acesso/papel; só agora emitimos a URL assinada
  // e fazemos proxy dela. Gabarito segue o mesmo caminho, sem URL pública.
  let upstreamUrl = material.fileUrl;
  if (parseCourseMediaRef(material.fileUrl)) {
    try {
      const signed = await createSignedCourseMediaUrl(material.fileUrl, 600);
      if (!signed) throw new Error("referência inválida");
      upstreamUrl = signed;
    } catch {
      return NextResponse.json(
        { error: "Arquivo ainda não disponível para este material." },
        { status: 404 },
      );
    }
  } else if (!parsePublicMaterialPdfPath(material.fileUrl) && !isAllowedMaterialRemoteUrl(material.fileUrl)) {
    return NextResponse.json(
      { error: "A origem deste material não é autorizada para download pelo site." },
      { status: 502 },
    );
  }

  const range = request.headers.get("range");
  let upstream: Response;
  try {
    // Redirect manual revalidado salto a salto: a origem permitida não
    // pode redirecionar o proxy para host arbitrário (SSRF).
    const fetchInit = {
      headers: range ? { Range: range } : undefined,
      signal: AbortSignal.timeout(30_000),
    };
    upstream = parsePublicMaterialPdfPath(upstreamUrl)
      ? await fetchPublicMaterialPdf(upstreamUrl, fetchInit)
      : await fetchMaterialRemote(upstreamUrl, fetchInit);
  } catch {
    return NextResponse.json(
      { error: "Não foi possível buscar o arquivo agora. Tente novamente." },
      { status: 502 },
    );
  }
  if (!upstream.ok && upstream.status !== 206) {
    await upstream.body?.cancel().catch(() => undefined);
    return NextResponse.json(
      { error: "Não foi possível buscar o arquivo agora. Tente novamente." },
      { status: 502 },
    );
  }
  const upstreamType = upstream.headers.get("content-type") || "";
  if (upstreamType.includes("text/html")) {
    await upstream.body?.cancel().catch(() => undefined);
    return NextResponse.json(
      { error: "O link do material não retornou o arquivo original." },
      { status: 502 },
    );
  }

  // Só tipos seguros exibem inline; SVG/Office/ZIP/desconhecido sai como
  // attachment octet-stream, com CSP sandbox e nosniff: conteúdo ativo do
  // upstream nunca executa na origem do site.
  const safe = safeMaterialContentType(upstreamType);
  const baseName = material.title.replace(/[^\w.-]+/g, "_") || "material";
  const fileName =
    safe.extension && !baseName.toLowerCase().endsWith(`.${safe.extension}`)
      ? `${baseName}.${safe.extension}`
      : baseName;
  const headers = new Headers({
    "Content-Type": safe.contentType,
    "Cache-Control": "private, no-store",
    "Content-Disposition": `${tokenPayload.purpose === "preview" && safe.disposition === "inline" ? "inline" : "attachment"}; filename="${fileName}"`,
    "Content-Security-Policy": "sandbox",
    "X-Content-Type-Options": "nosniff",
  });
  for (const name of ["content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(capResponseBody(upstream.body, MATERIAL_PROXY_MAX_BYTES), {
    status: upstream.status,
    headers,
  });
}
