import { isAdminRole } from "@/lib/role-capabilities";
import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { verifyPassword } from "./password";
import { db } from "./db";
import { eventLogs, users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { getAuthSecret } from "./auth-secret";
import { allowLimitedRequest, getRequestIp } from "./contact-rate-limit";
import { hasClassroomReadonlyScope, persistClassroomConnection } from "./google-classroom-oauth";
import { ensureSuperAdminRole } from "./super-admin-schema";
import { getSessionVersion, isSessionVersionCurrent } from "./session-version";

// Único escopo do Google cujo access token pode viver no JWT da sessão
// (autorização explícita na página do calendário). Login básico e demais
// escopos não guardam access token; refresh token nunca é guardado.
const GOOGLE_CALENDAR_READONLY_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";

function hasCalendarReadonlyScope(scope: unknown) {
  return typeof scope === "string" && scope.split(/\s+/).includes(GOOGLE_CALENDAR_READONLY_SCOPE);
}

function clearGoogleAccessClaims(token: Record<string, unknown>) {
  delete token.accessToken;
  delete token.accessTokenExpires;
  delete token.scope;
}

// Invalidação da sessão: além das claims de autorização, limpa também o
// acesso ao Google (accessToken/scope) e o provider.
function invalidateToken(token: Record<string, unknown>) {
  token.id = undefined;
  token.role = undefined;
  token.approvalStatus = undefined;
  token.mustChangePassword = undefined;
  clearGoogleAccessClaims(token);
  delete token.provider;
  token.deletedAt = new Date().toISOString();
}

export const authOptions: NextAuthOptions = {
  providers: [
    ...(process.env.GOOGLE_CLIENT_ID ? [GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      allowDangerousEmailAccountLinking: false,
      authorization: {
        params: {
          // Login básico não solicita escopos do Google Workspace.
          // Calendar/Classroom devem ser autorizados em fluxos explícitos para não bloquear o acesso da conta.
          prompt: "select_account",
          response_type: "code",
          scope: "openid email profile"
        }
      }
    })] : []),
    CredentialsProvider({
      name: "E-mail e senha",
      credentials: { email: { label: "E-mail", type: "email" }, password: { label: "Senha", type: "password" } },
      async authorize(credentials, request) {
        const email = String(credentials?.email || "").trim().toLowerCase();
        const password = String(credentials?.password || "");
        if (!email || !password) return null;

        const ip = getRequestIp(request.headers || {});
        if (!(await allowLimitedRequest("login-ip", ip, 30))) return null;
        if (!(await allowLimitedRequest("login-email", email, 10))) return null;

        const existingUser = await db.query.users.findFirst({ where: eq(users.email, email) });
        if (!existingUser || existingUser.deletedAt || !verifyPassword(password, existingUser.passwordHash)) return null;
        return { id: String(existingUser.id), email: existingUser.email || email, name: existingUser.name || email, image: existingUser.avatarUrl || undefined };
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!user.email) return false;

      if (account?.provider === "google") {
        const email = user.email.trim().toLowerCase();
        if (!email) return false;
        const googleProfile = profile as { email_verified?: boolean } | undefined;
        if (googleProfile && googleProfile.email_verified === false) return false;
        user.email = email;
      }

      try {
        const existingUser = await db.query.users.findFirst({
          where: eq(users.email, user.email),
        });

        if (existingUser?.deletedAt) {
          return false;
        }

        if (!existingUser) {
          // Nova conta criada sem nenhuma matrícula ou progresso automático (vazia por padrão).
          // Papel de admin NUNCA é concedido aqui: só seed explícito no banco ou
          // ação de super-admin existente pode atribuir o papel "admin".
          await db
            .insert(users)
            .values({
              openId: account?.providerAccountId || "",
              name: user.name || "User",
              email: user.email,
              loginMethod: "google",
              role: "user",
              approvalStatus: "pending",
              avatarUrl: user.image || null,
            })
            .returning();
        }

        if (account?.provider === "google" && account.scope && hasClassroomReadonlyScope(account.scope)) {
          const classroomUser = await db.query.users.findFirst({
            where: eq(users.email, user.email),
            columns: { id: true },
          });
          if (classroomUser?.id && account.providerAccountId) {
            await persistClassroomConnection({
              userId: classroomUser.id,
              googleAccountId: account.providerAccountId,
              googleEmail: user.email,
              account,
              authorizedRole: isAdminRole(existingUser?.role) ? "admin" : existingUser?.role === "professor" ? "teacher" : "student",
            });
          }
        }

        return true;
      } catch (error) {
        console.error("Error in signIn callback:", error);
        return false;
      }
    },

    async session({ session, token }) {
      if (session.user) {
        if (token.id) {
          session.user.id = token.id as string;
        }
        if (token.role) {
          session.user.role = token.role as "user" | "professor" | "admin" | "super_admin";
        }
        if (token.approvalStatus) {
          session.user.approvalStatus = token.approvalStatus as "pending" | "approved" | "rejected";
        }
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
        if (token.provider) {
          session.user.provider = token.provider as string;
        }
        if (token.avatarUrl) {
          session.user.avatarUrl = token.avatarUrl as string;
          session.user.image = token.avatarUrl as string;
        } else if (token.picture) {
          session.user.image = token.picture as string;
        }
      }

      return session;
    },

    async jwt({ token, user, account }) {
      // Refresh token nunca fica no JWT: apaga inclusive o legado de
      // sessões emitidas antes desta regra.
      delete token.refreshToken;

      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.picture = user.image || token.picture || null;
      }

      if (account) {
        token.provider = account.provider;
        if (
          account.provider === "google" &&
          account.access_token &&
          hasCalendarReadonlyScope(account.scope)
        ) {
          token.accessToken = account.access_token;
          token.accessTokenExpires = account.expires_at ? account.expires_at * 1000 : undefined;
          token.scope = account.scope;
        } else {
          // Sem o escopo de leitura do Calendar, nenhum access token do
          // Google é guardado (nem sobra um de autorização anterior).
          clearGoogleAccessClaims(token);
        }
      } else if (!hasCalendarReadonlyScope(token.scope)) {
        // Token legado com access token de outro escopo (ou sem escopo):
        // limpa na primeira renovação da sessão.
        clearGoogleAccessClaims(token);
      }

      if (token.email) {
        try {
          // Transição do superadmin: garante o papel no banco (idempotente)
          // antes de ler o usuário, para o token já nascer com super_admin.
          await ensureSuperAdminRole();
          const dbUser = await db.query.users.findFirst({
            where: eq(users.email, token.email as string),
          });
          if (dbUser) {
            // Sessão emitida antes da última troca/reset de senha cai aqui:
            // a versão do token precisa ser a atual do banco. Token legado
            // sem versão adota a atual uma vez (não desloga todo mundo).
            const currentSessionVersion = await getSessionVersion(dbUser.id);
            if (!user && !isSessionVersionCurrent(token.sessionVersion, currentSessionVersion)) {
              invalidateToken(token);
              return token;
            }
            token.sessionVersion = currentSessionVersion;
            token.role = dbUser.role;
            token.approvalStatus = dbUser.approvalStatus;
            token.mustChangePassword = dbUser.mustChangePassword;
            token.deletedAt = dbUser.deletedAt?.toISOString() ?? null;
            token.id = dbUser.id.toString();
            token.avatarUrl = dbUser.avatarUrl;
            token.picture = dbUser.avatarUrl || token.picture || null;
          } else {
            invalidateToken(token);
          }
        } catch (error) {
          console.error("Error resolving user role in jwt callback:", error);
          invalidateToken(token);
        }

        // O papel e o approvalStatus do token vêm exclusivamente do banco.
        // Nenhum e-mail concede papel de admin por si só.
      }

      return token;
    },

    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      else if (new URL(url).origin === baseUrl) return url;
      return baseUrl;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
    updateAge: 12 * 60 * 60,
  },
  jwt: {
    secret: getAuthSecret(),
    maxAge: 7 * 24 * 60 * 60,
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === "production" ? "__Secure-next-auth.session-token" : "next-auth.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
      },
    },
  },
  events: {
    async signIn({ user, account, profile }) {
      console.log(`User signed in securely: ${user.email}`);
      if (!user.email) return;
      try {
        const dbUser = await db.query.users.findFirst({ where: eq(users.email, user.email) });
        if (!dbUser) return;
        const signedInAt = new Date();
        await Promise.all([
          db.update(users).set({ lastSignedIn: signedInAt, updatedAt: signedInAt }).where(eq(users.id, dbUser.id)),
          db.insert(eventLogs).values({
            userId: dbUser.id,
            userEmail: dbUser.email,
            eventType: "login",
            details: JSON.stringify({ provider: account?.provider || "unknown" }),
          }),
        ]);
      } catch (error) {
        console.error("Unable to persist login audit event:", error);
      }
    },
    async signOut() {
      console.log("User signed out securely");
    },
  },
  debug: false,
};
