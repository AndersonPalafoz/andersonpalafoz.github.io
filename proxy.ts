// Middleware de proteção de rotas (admin e dashboard) usando NextAuth JWT
import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSecret } from "@/lib/auth-secret";
import { checkCsrf } from "@/lib/csrf";

// O papel vem do token JWT, que o callback `jwt` preenche exclusivamente a
// partir do banco. O e-mail, sozinho, NUNCA concede acesso: a concessão de
// super-admin por e-mail em `lib/role-capabilities.ts` não é usada aqui,
// senão uma conta com o e-mail administrativo mas papel "user" no banco
// entraria no painel. Papel de admin só existe por seed explícito no banco
// ou ação de super-admin já existente.
function hasAdminRole(role: unknown) {
  return role === "admin" || role === "super_admin";
}

function hasProfessorRole(role: unknown) {
  return role === "professor" || role === "admin" || role === "super_admin";
}

export async function proxy(request: NextRequest) {
  // CSRF: mutações /api exigem origem do próprio site e Content-Type de
  // API conhecida (exceções: webhook Stripe assinado, cron autenticado,
  // NextAuth e relatório CSP — ver lib/csrf.ts).
  const csrf = checkCsrf({
    method: request.method,
    pathname: request.nextUrl.pathname,
    requestOrigin: request.nextUrl.origin,
    origin: request.headers.get("origin"),
    secFetchSite: request.headers.get("sec-fetch-site"),
    contentType: request.headers.get("content-type"),
    contentLength: request.headers.get("content-length"),
  });
  if (!csrf.ok) {
    return NextResponse.json(
      { error: csrf.error },
      { status: csrf.status, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const token = await getToken({
    req: request,
    secret: getAuthSecret(),
  });

  const pathname = request.nextUrl.pathname;
  // "Ver como aluno": com o cookie de prévia (gravado pela rota auditada
  // de superadmin), a visão é a do aluno de verdade — não só o menu.
  // Páginas e APIs de admin/professor (e o material pago da vitrine, que
  // só superadmin abre) ficam inacessíveis, e mutações em /api seguem
  // bloqueadas (somente leitura). Sair da prévia continua permitido.
  const studentPreview =
    request.cookies.get("ap_role_preview")?.value === "student" &&
    hasAdminRole(token?.role);
  if (studentPreview && pathname !== "/api/admin/role-preview") {
    const privilegedApi = [
      "/api/admin/",
      "/api/professor/",
      "/api/materiais-vitrine/",
      "/api/course-offers",
      "/api/grades/",
      "/api/upload",
    ].some((prefix) => pathname.startsWith(prefix)) ||
      // Fila de correção do professor; /api/speaking/attempts é do aluno.
      pathname === "/api/speaking";
    if (privilegedApi) {
      return NextResponse.json(
        { error: 'Modo "ver como aluno": conteúdo de admin/professor não fica visível nesta visualização.' },
        { status: 403, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    if (
      pathname.startsWith("/api/") &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method)
    ) {
      return NextResponse.json(
        { error: 'Modo "ver como aluno" é somente leitura. Saia da visualização para fazer alterações.' },
        { status: 403, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    if (pathname.startsWith("/admin") || pathname.startsWith("/professor")) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }
  const isAdminRoute = pathname.startsWith("/admin");
  const isDashboardRoute = pathname.startsWith("/dashboard");
  const isProfessorRoute = pathname.startsWith("/professor");

  if (!isAdminRoute && !isDashboardRoute && !isProfessorRoute) {
    return NextResponse.next();
  }

  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const isApproved = token.approvalStatus === "approved";
  const isActive = !token.deletedAt;

  // O painel é reservado ao papel admin e ao acesso aprovado.
  if (isAdminRoute) {
    if (!hasAdminRole(token.role) || !isApproved || !isActive) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  // O painel do professor é reservado a professores e administradores aprovados.
  if (isProfessorRoute) {
    const canAccessTeacherPanel = hasProfessorRole(token.role);
    if (!canAccessTeacherPanel || !isActive || !isApproved) {
      const destination = token.approvalStatus === "rejected" || !isActive
        ? "/acesso-negado?reason=blocked"
        : "/acesso-pendente";
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  // Cursos, progresso e perfil só ficam disponíveis para contas aprovadas.
  if (isDashboardRoute) {
    if (!isActive || token.approvalStatus !== "approved") {
      const destination = token.approvalStatus === "rejected" || !isActive
        ? "/acesso-negado?reason=blocked"
        : "/acesso-pendente";
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/dashboard/:path*", "/professor/:path*", "/api/:path*"],
};
