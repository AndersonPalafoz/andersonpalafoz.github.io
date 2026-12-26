import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { verifyPasswordOrDummy } from "./password";
import { db } from "./db";
import { eventLogs, users } from "@/drizzle/schema";
import { eq } from "drizzle-orm";
import { getAuthSecret } from "./auth-secret";
import { allowLimitedRequest, getRequestIp, getLimitedRequestCount } from "./contact-rate-limit";
import { ensureSuperAdminRole } from "./super-admin-schema";
import { getSessionVersion, isSessionVersionCurrent } from "./session-version";
import {
  decideGoogleMerge,
  getEmailVerifiedAt,
  invalidatePrecreatedPasswordOnGoogleMerge,
  markEmailVerified,
} from "./email-verification";

// Nenhum access token do Google vive no JWT da sessão (integrações do
// Google Workspace removidas em 24/12/2026). Refresh token nunca é guardado.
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
  delete token.reauthAt;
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
        // Lockout conta só FALHAS por e-mail: login correto não consome o
        // limite (antes, sucesso também contava e ajudava a trancar a
        // vítima). A consulta não consome; a falha é registrada abaixo.
        const priorFailures = await getLimitedRequestCount("login-email-failures", email);
        if (priorFailures >= 10) return null;

        const existingUser = await db.query.users.findFirst({ where: eq(users.email, email) });
        // scrypt roda mesmo sem conta/sem senha (hash fictício): o tempo
        // de resposta não enumera e-mails cadastrados.
        const passwordOk = verifyPasswordOrDummy(password, existingUser?.passwordHash);
        if (!existingUser || existingUser.deletedAt || !passwordOk) {
          await allowLimitedRequest("login-email-failures", email, 10).catch(() => false);
          // Atraso progressivo por falha acumulada (teto de 1s): força
          // bruta fica lenta sem punir o primeiro erro de digitação.
          const delayMs = Math.min(priorFailures, 10) * 100;
          if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
          return null;
        }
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
          const [created] = await db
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
          // Login Google com e-mail verificado já prova o controle do
          // e-mail; registrar é best-effort (loginMethod google também
          // conta como provado nas regras de lib/email-verification.ts).
          if (created?.id) {
            await markEmailVerified(db, created.id).catch((error) =>
              console.error("Não foi possível registrar e-mail verificado:", error),
            );
          }
        } else if (account?.provider === "google") {
          // Pré-sequestro: conta de senha criada sem provar o e-mail NÃO
          // funde silenciosamente com o Google do dono. A senha pré-criada
          // (que pode ser do atacante) é invalidada, as sessões caem e a
          // pessoa define uma senha nova já autenticada, se quiser.
          const emailVerifiedAt = await getEmailVerifiedAt(existingUser.id);
          const decision = decideGoogleMerge({ ...existingUser, emailVerifiedAt });
          if (decision === "invalidate-precreated-password") {
            await invalidatePrecreatedPasswordOnGoogleMerge(existingUser.id);
          } else if (!emailVerifiedAt) {
            await markEmailVerified(db, existingUser.id).catch((error) =>
              console.error("Não foi possível registrar e-mail verificado:", error),
            );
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
        if (typeof token.reauthAt === "number") {
          session.user.reauthAt = token.reauthAt;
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

    async jwt({ token, user, account, profile }) {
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
        // Reautenticação recente (ações sensíveis, lib/reauth.ts): só conta
        // quando o Google confirma o instante em que a pessoa digitou a
        // senha (`auth_time`, devolvido no fluxo prompt=login+max_age=0).
        // Login Google comum/SSO silencioso não renova a reautenticação.
        // Login por senha acabou de digitar a senha: conta como recente.
        const authTime = (profile as { auth_time?: unknown } | undefined)?.auth_time;
        if (account.provider === "google" && typeof authTime === "number" && authTime > 0) {
          token.reauthAt = authTime * 1000;
        } else if (account.provider === "credentials") {
          token.reauthAt = Date.now();
        }
      }
      // Limpa qualquer access token do Google, inclusive legado de sessões
      // emitidas quando integrações do Google ainda eram conectadas.
      clearGoogleAccessClaims(token);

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
