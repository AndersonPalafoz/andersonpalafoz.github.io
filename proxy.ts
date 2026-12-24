// Middleware de proteção de rotas (admin e dashboard) usando NextAuth JWT
import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSecret } from "@/lib/auth-secret";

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
  const token = await getToken({
    req: request,
    secret: getAuthSecret(),
  });

  const pathname = request.nextUrl.pathname;
  // "Ver como aluno" somente leitura: com o cookie de prévia (gravado pela
  // rota auditada de superadmin), mutações em /api são bloqueadas no
  // servidor. Sair da prévia (a própria rota) continua permitido.
  if (
    pathname.startsWith("/api/") &&
    pathname !== "/api/admin/role-preview" &&
    request.cookies.get("ap_role_preview")?.value === "student" &&
    !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
    hasAdminRole(token?.role)
  ) {
    return NextResponse.json(
      { error: 'Modo "ver como aluno" é somente leitura. Saia da visualização para fazer alterações.' },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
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
