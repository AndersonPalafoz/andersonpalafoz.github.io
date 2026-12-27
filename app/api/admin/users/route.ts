import { SUPER_ADMIN_EMAIL, isAdminRole, isSuperAdminRole, isSuperadmin, type StoredRole } from "@/lib/role-capabilities";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { deleteUserWithStorage } from "@/lib/lgpd-server";
import { users, courseOfferStudents } from "@/drizzle/schema";
import { and, desc, eq, ilike, isNull, ne, not, or } from "drizzle-orm";
import { ADMIN_AUDIT_ACTIONS, logAdminActivity } from "@/lib/admin-audit";
import { requireAdmin } from "@/lib/admin-auth";
import { readLimitedJsonObject } from "@/lib/api-body";
import {
  getEmailVerifiedAt,
  getEmailVerifiedAtMap,
  isAccountEmailVerified,
} from "@/lib/email-verification";
import { bumpSessionVersion } from "@/lib/session-version";

const NO_STORE = { "Cache-Control": "private, no-store" };

const VALID_ROLES = ["user", "professor", "admin"] as const;
const VALID_APPROVAL_STATUSES = ["pending", "approved", "rejected"] as const;

type Role = (typeof VALID_ROLES)[number];
type ApprovalStatus = (typeof VALID_APPROVAL_STATUSES)[number];

function parseUserId(value: unknown) {
  const userId = typeof value === "number" ? value : Number(value);
  return Number.isInteger(userId) && userId > 0 ? userId : null;
}

function serializeUser(user: typeof users.$inferSelect, offerCount = 0, emailVerifiedAt: Date | null = null) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    approvalStatus: user.approvalStatus,
    teacherId: user.teacherId,
    deletedAt: user.deletedAt,
    phone: user.phone,
    location: user.location,
    bio: user.bio,
    loginMethod: user.loginMethod,
    // Fila de aprovação mostra método e verificação: aprovar conta de
    // senha sem e-mail provado é o vetor do pré-sequestro.
    emailVerified: isAccountEmailVerified(user, emailVerifiedAt),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lastSignedIn: user.lastSignedIn,
    offerCount,
  };
}

// GET /api/admin/users - Lista usuários, incluindo contas pendentes e excluídas logicamente.
// Paginação opcional (?limit=1..1000&offset=0); sem parâmetros, teto de 1000
// e `total` na resposta para a tela saber se há mais.
export async function GET(request?: NextRequest) {
  try {
    const session = await requireAdmin();

    if (!session) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
    }
    const hasGlobalGovernance = isSuperadmin({ email: session.user.email, role: session.user.role as StoredRole });

    const allUsers = await db.query.users.findMany({
      where: and(
        or(isNull(users.loginMethod), ne(users.loginMethod, "manual_external")),
        or(isNull(users.email), not(ilike(users.email, "%@external.placeholder"))),
      ),
      orderBy: [desc(users.createdAt)],
    });

    const offerMemberships = await db.select({ userId: courseOfferStudents.userId }).from(courseOfferStudents);
    const offerCounts = offerMemberships.reduce<Map<number, number>>((counts, membership) => {
      if (membership.userId) counts.set(membership.userId, (counts.get(membership.userId) || 0) + 1);
      return counts;
    }, new Map());
    const visibleUsers = hasGlobalGovernance
      ? allUsers
      : allUsers.filter((user) => !isAdminRole(user.role) && user.email?.toLowerCase() !== SUPER_ADMIN_EMAIL);
    const params = new URL(request?.url ?? "http://localhost/api/admin/users").searchParams;
    const rawLimit = Number(params.get("limit"));
    const rawOffset = Number(params.get("offset"));
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 1000) : 1000;
    const offset = Number.isInteger(rawOffset) && rawOffset > 0 ? rawOffset : 0;
    const page = visibleUsers.slice(offset, offset + limit);
    const verifiedAtByUser = await getEmailVerifiedAtMap(page.map((user) => user.id));
    return NextResponse.json(
      { users: page.map((user) => serializeUser(user, offerCounts.get(user.id) || 0, verifiedAtByUser.get(user.id) ?? null)), total: visibleUsers.length, limit, offset },
      { headers: NO_STORE },
    );
  } catch (error) {
    console.error("Error fetching users:", error);
    return NextResponse.json({ error: "Não foi possível carregar os usuários." }, { status: 500, headers: NO_STORE });
  }
}

// PUT /api/admin/users - Edita papel/status e campos não sensíveis.
export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdmin();

    if (!session) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
    }
    const hasGlobalGovernance = isSuperadmin({ email: session.user.email, role: session.user.role as StoredRole });

    const parsed = await readLimitedJsonObject(request, 8192);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status, headers: NO_STORE });
    }
    const body = parsed.value;
    const userId = parseUserId(body.userId);

    if (!userId) {
      return NextResponse.json({ error: "userId inválido." }, { status: 400, headers: NO_STORE });
    }

    const targetUser = await db.query.users.findFirst({ where: eq(users.id, userId) });

    if (!targetUser) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404, headers: NO_STORE });
    }

    const isProtectedAccount = targetUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL || isSuperAdminRole(targetUser.role);

    if (!hasGlobalGovernance && (isProtectedAccount || isAdminRole(targetUser.role))) {
      return NextResponse.json({ error: "Administradores só podem gerenciar alunos e professores." }, { status: 403, headers: NO_STORE });
    }

    if (body.action === "revoke-sessions") {
      // Revogação administrativa: derruba todos os JWTs do usuário
      // (token roubado/aparelho perdido) sem trocar a senha dele.
      if (isProtectedAccount && !hasGlobalGovernance) {
        return NextResponse.json({ error: "Somente o superadministrador pode revogar as sessões da conta principal." }, { status: 403, headers: NO_STORE });
      }
      const version = await bumpSessionVersion(userId);
      if (!version) {
        return NextResponse.json({ error: "Não foi possível revogar as sessões agora. Tente novamente." }, { status: 502, headers: NO_STORE });
      }
      await logAdminActivity({
        adminEmail: session.user?.email ?? SUPER_ADMIN_EMAIL,
        action: ADMIN_AUDIT_ACTIONS.REVOKE_SESSIONS,
        targetName: targetUser.name,
        targetEmail: targetUser.email,
        details: "Sessões revogadas pela administração; novo login exigido em todos os aparelhos.",
      });
      return NextResponse.json({ message: "Sessões revogadas. O usuário precisará entrar novamente." }, { headers: NO_STORE });
    }

    if (body.action === "restore") {
      if (isProtectedAccount) {
        return NextResponse.json({ error: "A conta principal não precisa de recuperação." }, { status: 400, headers: NO_STORE });
      }

      const restoredUser = await db
        .update(users)
        .set({ deletedAt: null, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning();

      await logAdminActivity({
        adminEmail: session.user?.email ?? SUPER_ADMIN_EMAIL,
        action: ADMIN_AUDIT_ACTIONS.RESTORE,
        targetName: targetUser.name,
        targetEmail: targetUser.email,
        details: hasGlobalGovernance ? "Conta recuperada pelo superadministrador." : "Conta recuperada por administrador.",
      });

      return NextResponse.json({ message: "Usuário recuperado.", user: serializeUser(restoredUser[0], 0, await getEmailVerifiedAt(restoredUser[0].id)) }, { headers: NO_STORE });
    }

    // Pré-sequestro: conta de senha com e-mail NÃO verificado não é
    // aprovada nem promovida a professor/admin só pelo nome/e-mail da
    // fila. A administração pode confirmar explicitamente que conferiu a
    // identidade por outra via (confirmUnverifiedEmail) — a conta segue
    // não verificada, então uma fusão Google posterior ainda invalida a
    // senha pré-criada e o convite de professor continua exigindo prova.
    const wantsApproval = body.approvalStatus === "approved" && targetUser.approvalStatus !== "approved";
    const wantsPromotion =
      typeof body.role === "string" &&
      body.role !== targetUser.role &&
      (body.role === "professor" || body.role === "admin");
    let approvedUnverifiedWithConfirmation = false;
    if ((wantsApproval || wantsPromotion) && !isProtectedAccount) {
      const emailVerifiedAt = await getEmailVerifiedAt(targetUser.id);
      if (!isAccountEmailVerified(targetUser, emailVerifiedAt)) {
        if (body.confirmUnverifiedEmail !== true) {
          return NextResponse.json(
            {
              error: "Esta conta foi criada com e-mail e senha, mas o e-mail ainda não foi confirmado. Peça para a pessoa confirmar o link enviado ao e-mail ou entrar com o Google; só aprove/promova sem isso se você conferiu a identidade por outra via.",
              code: "email_unverified",
            },
            { status: 409, headers: NO_STORE },
          );
        }
        approvedUnverifiedWithConfirmation = true;
      }
    }

    const updates: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };

    if (body.role !== undefined) {
      if (!VALID_ROLES.includes(body.role as Role)) {
        return NextResponse.json({ error: "Papel inválido." }, { status: 400, headers: NO_STORE });
      }
      if (!hasGlobalGovernance && isAdminRole(body.role as Role)) {
        return NextResponse.json({ error: "Somente o superadministrador pode promover uma conta a administrador." }, { status: 403, headers: NO_STORE });
      }
      if (isProtectedAccount && body.role !== targetUser.role) {
        return NextResponse.json({ error: "O super-admin principal não pode perder esse papel." }, { status: 403, headers: NO_STORE });
      }
      updates.role = body.role as Role;
    }

    if (body.approvalStatus !== undefined) {
      if (!VALID_APPROVAL_STATUSES.includes(body.approvalStatus as ApprovalStatus)) {
        return NextResponse.json({ error: "Status de aprovação inválido." }, { status: 400, headers: NO_STORE });
      }
      if (isProtectedAccount && body.approvalStatus !== "approved") {
        return NextResponse.json({ error: "A conta principal deve permanecer aprovada." }, { status: 403, headers: NO_STORE });
      }
      updates.approvalStatus = body.approvalStatus as ApprovalStatus;
    }

    const FIELD_CAPS = { name: 180, phone: 32, location: 120, bio: 1000 } as const;
    for (const field of ["name", "phone", "location", "bio"] as const) {
      if (body[field] !== undefined) {
        if (body[field] !== null && typeof body[field] !== "string") {
          return NextResponse.json({ error: `Campo ${field} inválido.` }, { status: 400, headers: NO_STORE });
        }
        const value = body[field] === null ? null : (body[field] as string).trim();
        if (value !== null && value.length > FIELD_CAPS[field]) {
          return NextResponse.json(
            { error: `Campo ${field} excede ${FIELD_CAPS[field]} caracteres.` },
            { status: 400, headers: NO_STORE },
          );
        }
        updates[field] = value;
      }
    }

    if (body.teacherId !== undefined) {
      const tId = body.teacherId === null || body.teacherId === "" ? null : Number(body.teacherId);
      updates.teacherId = Number.isInteger(tId) ? tId : null;
    }

    const updatedUser = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, userId))
      .returning();

    // Papel/status mudou: JWT antigo carrega claims velhas — derruba as
    // sessões para o novo estado valer de imediato em todas as telas.
    if (
      (body.role !== undefined && body.role !== targetUser.role) ||
      (body.approvalStatus !== undefined && body.approvalStatus !== targetUser.approvalStatus)
    ) {
      await bumpSessionVersion(userId);
    }

    const auditEmail = session.user?.email ?? SUPER_ADMIN_EMAIL;
    if (body.role !== undefined && body.role !== targetUser.role) {
      await logAdminActivity({
        adminEmail: auditEmail,
        action: ADMIN_AUDIT_ACTIONS.ROLE_CHANGE,
        targetName: targetUser.name,
        targetEmail: targetUser.email,
        details: `Papel alterado de ${targetUser.role} para ${body.role}.`,
      });
    }
    if (body.approvalStatus !== undefined && body.approvalStatus !== targetUser.approvalStatus) {
      await logAdminActivity({
        adminEmail: auditEmail,
        action: body.approvalStatus === "approved" ? ADMIN_AUDIT_ACTIONS.APPROVE : ADMIN_AUDIT_ACTIONS.REJECT,
        targetName: targetUser.name,
        targetEmail: targetUser.email,
        details: `Status alterado de ${targetUser.approvalStatus} para ${body.approvalStatus}.${approvedUnverifiedWithConfirmation ? " E-mail não verificado: identidade conferida pela administração por outra via (confirmação explícita)." : ""}`,
      });
    }

    return NextResponse.json({ message: "Usuário atualizado.", user: serializeUser(updatedUser[0], 0, await getEmailVerifiedAt(updatedUser[0].id)) }, { headers: NO_STORE });
  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json({ error: "Não foi possível atualizar o usuário." }, { status: 500, headers: NO_STORE });
  }
}

// DELETE /api/admin/users?id=123           - Exclusão lógica, preservando histórico e recuperação.
// DELETE /api/admin/users?id=123&permanent=true - Exclusão definitiva. Só é permitida se o
// usuário já estiver na lixeira (exclusão lógica é sempre o primeiro passo).
export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdmin();

    if (!session) {
      return NextResponse.json({ error: "Acesso restrito à administração." }, { status: 403, headers: NO_STORE });
    }
    const hasGlobalGovernance = isSuperadmin({ email: session.user.email, role: session.user.role as StoredRole });

    const url = new URL(request.url);
    const userId = parseUserId(url.searchParams.get("id"));
    const permanent = url.searchParams.get("permanent") === "true";

    if (!userId) {
      return NextResponse.json({ error: "userId inválido." }, { status: 400, headers: NO_STORE });
    }

    const targetUser = await db.query.users.findFirst({ where: eq(users.id, userId) });

    if (!targetUser) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404, headers: NO_STORE });
    }

    if (targetUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL || isSuperAdminRole(targetUser.role)) {
      return NextResponse.json({ error: "A conta principal não pode ser excluída." }, { status: 403, headers: NO_STORE });
    }
    if (!hasGlobalGovernance && isAdminRole(targetUser.role)) {
      return NextResponse.json({ error: "Administradores não podem excluir outras contas administrativas." }, { status: 403, headers: NO_STORE });
    }

    if (permanent) {
      if (!hasGlobalGovernance) {
        return NextResponse.json({ error: "A exclusão definitiva é exclusiva do superadministrador." }, { status: 403, headers: NO_STORE });
      }
      if (!targetUser.deletedAt) {
        return NextResponse.json(
          { error: "Exclua o usuário logicamente primeiro (ele precisa estar na lixeira) antes de excluir definitivamente." },
          { status: 400, headers: NO_STORE },
        );
      }

      let deletion;
      try {
        deletion = await deleteUserWithStorage(userId);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Não foi possível excluir o usuário definitivamente.";
        return NextResponse.json({ error: message }, { status: 409, headers: NO_STORE });
      }

      // Auditoria pós-exclusão já nasce anonimizada: registrar nome/e-mail
      // aqui recriaria o dado que a exclusão acabou de apagar.
      const retainedTotal =
        deletion.retained.certificates + deletion.retained.purchases + deletion.retained.manualPayments;
      await logAdminActivity({
        adminEmail: session.user?.email ?? SUPER_ADMIN_EMAIL,
        action: ADMIN_AUDIT_ACTIONS.PERMANENT_DELETE,
        targetName: null,
        targetEmail: null,
        details: deletion.tombstone
          ? `Conta excluída e anonimizada; retenção legal mínima de ${retainedTotal} registro(s) (certificado/pagamento) até o prazo de 5 anos. Arquivos removidos: ${deletion.storage.removed}; em fila de remoção: ${deletion.storage.queued}.`
          : `Conta e dados pessoais excluídos definitivamente. Arquivos removidos: ${deletion.storage.removed}; em fila de remoção: ${deletion.storage.queued}.`,
      });

      return NextResponse.json({
        message: deletion.tombstone
          ? "Usuário excluído e anonimizado. Registro mínimo de certificado/pagamento retido pelo prazo legal de 5 anos."
          : "Usuário excluído definitivamente.",
        retained: deletion.retained,
        storage: deletion.storage,
      }, { headers: NO_STORE });
    }

    const deletedUser = await db
      .update(users)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    await bumpSessionVersion(userId);

    await logAdminActivity({
      adminEmail: session.user?.email ?? SUPER_ADMIN_EMAIL,
      action: ADMIN_AUDIT_ACTIONS.SOFT_DELETE,
      targetName: targetUser.name,
      targetEmail: targetUser.email,
      details: hasGlobalGovernance ? "Conta excluída logicamente pelo superadministrador." : "Conta excluída logicamente por administrador.",
    });

    return NextResponse.json({ message: "Usuário excluído logicamente.", user: serializeUser(deletedUser[0], 0, await getEmailVerifiedAt(deletedUser[0].id)) }, { headers: NO_STORE });
  } catch (error) {
    console.error("Error deleting user:", error);
    return NextResponse.json({ error: "Não foi possível excluir o usuário." }, { status: 500, headers: NO_STORE });
  }
}
