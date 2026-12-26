import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { materials } from "@/drizzle/schema";
import { verifyMaterialDownloadToken } from "@/lib/material-download-token";
import { getMaterialDownloadUrl, isAllowedMaterialRemoteUrl } from "@/lib/material-download";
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
  } else if (!isAllowedMaterialRemoteUrl(material.fileUrl)) {
    return NextResponse.json(
      { error: "A origem deste material não é autorizada para download pelo site." },
      { status: 502 },
    );
  }

  const range = request.headers.get("range");
  const upstream = await fetch(getMaterialDownloadUrl(upstreamUrl), {
    headers: range ? { Range: range } : undefined,
    redirect: "follow",
    signal: AbortSignal.timeout(30_000),
  });
  if (!upstream.ok && upstream.status !== 206) {
    return NextResponse.json(
      { error: "Não foi possível buscar o arquivo agora. Tente novamente." },
      { status: 502 },
    );
  }
  const contentType = upstream.headers.get("content-type") || "application/octet-stream";
  if (contentType.includes("text/html")) {
    return NextResponse.json(
      { error: "O link do material não retornou o arquivo original." },
      { status: 502 },
    );
  }

  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": "private, no-store",
    "Content-Disposition": `${tokenPayload.purpose === "preview" ? "inline" : "attachment"}; filename="${material.title.replace(/[^\w.-]+/g, "_").replace(/\.pdf$/i, "")}.pdf"`,
  });
  for (const name of ["content-length", "content-range", "accept-ranges"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers });
}
