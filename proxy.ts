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
  matcher: ["/admin/:path*", "/dashboard/:path*", "/professor/:path*"],
};
