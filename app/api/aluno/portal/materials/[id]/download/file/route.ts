import { NextResponse } from "next/server";
import {
  capResponseBody,
  fetchMaterialRemote,
  isAllowedMaterialRemoteUrl,
  MATERIAL_PROXY_MAX_BYTES,
  safeMaterialContentType,
} from "@/lib/material-download";
import { verifyMaterialDownloadToken } from "@/lib/material-download-token";
import { loadPortalMaterialForUser, loadPortalTokenUser } from "@/lib/portal-material";

export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Proxy do arquivo de material do portal: token curto de escopo "portal"
 * + vínculo com a turma reconferido no banco a cada acesso. A URL crua
 * (Drive/Supabase) nunca aparece para o aluno; redirect da origem é
 * manual e revalidado, tipo ativo sai como attachment.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const materialId = Number((await params).id);
  if (!Number.isInteger(materialId) || materialId <= 0) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }
  const token = new URL(request.url).searchParams.get("token");
  const payload = verifyMaterialDownloadToken(token, materialId, Date.now(), "portal");
  if (!payload) {
    return NextResponse.json(
      { error: "Link de download expirado. Volte ao portal e baixe novamente." },
      { status: 403, headers: NO_STORE },
    );
  }
  const user = await loadPortalTokenUser(payload.userId);
  if (!user) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }
  const material = await loadPortalMaterialForUser(materialId, user);
  if (!material || !isAllowedMaterialRemoteUrl(material.fileUrl)) {
    return NextResponse.json({ error: "Material não encontrado." }, { status: 404, headers: NO_STORE });
  }

  const range = request.headers.get("range");
  let upstream: Response;
  try {
    upstream = await fetchMaterialRemote(material.fileUrl, {
      headers: range ? { Range: range } : undefined,
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return NextResponse.json(
      { error: "Não foi possível buscar o arquivo agora. Tente novamente." },
      { status: 502, headers: NO_STORE },
    );
  }
  if (!upstream.ok && upstream.status !== 206) {
    await upstream.body?.cancel().catch(() => undefined);
    return NextResponse.json(
      { error: "Não foi possível buscar o arquivo agora. Tente novamente." },
      { status: 502, headers: NO_STORE },
    );
  }
  const upstreamType = upstream.headers.get("content-type") || "";
  if (upstreamType.includes("text/html")) {
    await upstream.body?.cancel().catch(() => undefined);
    return NextResponse.json(
      { error: "O link do material não retornou o arquivo original." },
      { status: 502, headers: NO_STORE },
    );
  }

  const safe = safeMaterialContentType(upstreamType);
  const baseName = material.title.replace(/[^\w.-]+/g, "_") || "material";
  const fileName =
    safe.extension && !baseName.toLowerCase().endsWith(`.${safe.extension}`)
      ? `${baseName}.${safe.extension}`
      : baseName;
  const headers = new Headers({
    "Content-Type": safe.contentType,
    "Cache-Control": "private, no-store",
    "Content-Disposition": `${safe.disposition}; filename="${fileName}"`,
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
