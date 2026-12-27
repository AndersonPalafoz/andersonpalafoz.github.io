import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { getUserByEmail, updateUserProfile } from "@/lib/db";
import { AVATAR_MAX_BYTES, deleteAvatarObject, deletePreviousAvatar, uploadAvatar } from "@/lib/avatar";
import { readLimitedFormData, readLimitedJsonObject } from "@/lib/api-body";
import { UploadValidationError } from "@/lib/upload-content";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { decideCpfUpdate } from "@/lib/gates-evidencia-2fa-leaderboard-cpf";

// Só campos de perfil seguros vão para a resposta. Nunca devolva a linha
// inteira do usuário (ela inclui passwordHash e outros campos sensíveis).
function serializeProfileUser(user: {
  id: number;
  name: string | null;
  socialName: string | null;
  cpf: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  bio: string | null;
  avatarUrl: string | null;
}) {
  return {
    id: user.id,
    name: user.name,
    socialName: user.socialName,
    cpf: user.cpf,
    email: user.email,
    phone: user.phone,
    location: user.location,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
  };
}

// Validação do perfil no servidor (o formulário já valida, mas a API não
// pode confiar nele): tetos de tamanho e campo opcional vazio/null limpa
// o valor gravado (null), em vez de ignorar. CPF novo não é coletado.
const PROFILE_FIELD_LIMITS = {
  name: { label: "Nome", max: 160 },
  socialName: { label: "Nome social", max: 160 },
  phone: { label: "Celular", max: 32 },
  location: { label: "Localização", max: 120 },
  bio: { label: "Bio", max: 1000 },
} as const;

type ProfileTextField = keyof typeof PROFILE_FIELD_LIMITS;

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    const user = await getUserByEmail(session.user.email);
    if (!user || user.deletedAt || user.mustChangePassword) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    return NextResponse.json(
      { user: { id: user.id, name: user.name, socialName: user.socialName, cpf: user.cpf, email: user.email, phone: user.phone, location: user.location, bio: user.bio, avatarUrl: user.avatarUrl } },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error loading profile:", error);
    return NextResponse.json({ error: "Falha ao carregar perfil" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const currentUser = await getUserByEmail(session.user.email);
    if (!currentUser) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    }

    if (currentUser.deletedAt || currentUser.mustChangePassword) {
      return NextResponse.json({ error: "Esta conta está desativada" }, { status: 403 });
    }

    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const parsedForm = await readLimitedFormData(request, AVATAR_MAX_BYTES + 512 * 1024, {
        tooLarge: "A foto deve ter no máximo 2 MB.",
      });
      if (!parsedForm.ok) return NextResponse.json({ error: parsedForm.error }, { status: parsedForm.status });
      const formData = parsedForm.formData;
      const file = formData.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Selecione uma imagem" }, { status: 400 });
      }

      // No máximo 10 trocas de foto por hora por usuário (janela de 1h do
      // allowLimitedRequest), antes de processar/gravar o arquivo.
      if (!(await allowLimitedRequest("avatar-upload", String(currentUser.id), 10))) {
        return NextResponse.json(
          { error: "Muitas trocas de foto em pouco tempo. Tente novamente mais tarde." },
          { status: 429 },
        );
      }

      const previousAvatarUrl = currentUser.avatarUrl;
      const uploaded = await uploadAvatar(currentUser.id, file);
      const updated = await updateUserProfile(currentUser.id, {
        avatarUrl: uploaded.url,
      }).catch(async (error) => {
        // Banco falhou: não deixa o objeto novo órfão no bucket.
        await deleteAvatarObject(uploaded.objectPath).catch(() => undefined);
        throw error;
      });

      if (!updated[0]) {
        await deleteAvatarObject(uploaded.objectPath).catch(() => undefined);
        return NextResponse.json({ error: "Falha ao atualizar perfil" }, { status: 500 });
      }
      // Foto antiga sai do bucket: trocar a foto apaga o objeto anterior.
      await deletePreviousAvatar(previousAvatarUrl, currentUser.id, uploaded.objectPath);
      return NextResponse.json({ success: true, user: serializeProfileUser(updated[0]) });
    }

    const parsedBody = await readLimitedJsonObject(request, 16 * 1024, {
      invalid: "Informe os dados do perfil para atualizar.",
    });
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }
    const body = parsedBody.value;

    const update: {
      avatarUrl?: string | null;
      name?: string;
      socialName?: string | null;
      cpf?: string | null;
      phone?: string | null;
      location?: string | null;
      bio?: string | null;
    } = {};

    for (const field of Object.keys(PROFILE_FIELD_LIMITS) as ProfileTextField[]) {
      if (!(field in body)) continue;
      const { label, max } = PROFILE_FIELD_LIMITS[field];
      const value = body[field];
      if (field === "name") {
        if (typeof value !== "string" || value.trim().length === 0) {
          return NextResponse.json({ error: "Nome não pode ficar vazio" }, { status: 400 });
        }
      } else if (value === null || (typeof value === "string" && value.trim().length === 0)) {
        update[field] = null; // limpar campo opcional
        continue;
      } else if (typeof value !== "string") {
        return NextResponse.json({ error: `${label} deve ser um texto.` }, { status: 400 });
      }
      const trimmed = (value as string).trim();
      if (trimmed.length > max) {
        return NextResponse.json(
          { error: `${label} deve ter no máximo ${max} caracteres.` },
          { status: 400 },
        );
      }
      update[field] = trimmed;
    }

    if ("avatarUrl" in body) {
      // Só remover a foto por este caminho; trocar foto é o upload multipart.
      if (body.avatarUrl !== null) {
        return NextResponse.json({ error: "Para trocar a foto, use o envio de imagem." }, { status: 400 });
      }
      update.avatarUrl = null;
    }

    if ("cpf" in body) {
      // Coleta de CPF novo pausada (decisão 24/12/2026, collectNewCpf:false):
      // apagar sempre pode, igual/ausente mantém, novo/alterado é recusado
      // sem gravar nada. CPF já gravado não é apagado por esta regra.
      const value = body.cpf;
      if (value !== null && typeof value !== "string") {
        return NextResponse.json({ error: "Informe um CPF válido com 11 dígitos." }, { status: 400 });
      }
      const decision = decideCpfUpdate({ existing: currentUser.cpf, incoming: value });
      if (decision.action === "reject-new-collection") {
        return NextResponse.json({ error: decision.error }, { status: 403 });
      }
      if (decision.action === "clear") update.cpf = null;
    }

    const updated = await updateUserProfile(currentUser.id, update);

    if (!updated[0]) return NextResponse.json({ error: "Falha ao atualizar perfil" }, { status: 500 });
    if (update.avatarUrl === null) {
      // Remover a foto apaga o objeto do bucket, não só o campo no banco.
      await deletePreviousAvatar(currentUser.avatarUrl, currentUser.id);
    }
    return NextResponse.json({ success: true, user: serializeProfileUser(updated[0]) });
  } catch (error) {
    if (error instanceof UploadValidationError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error updating profile:", error);
    const message = error instanceof Error ? error.message : "Falha ao atualizar perfil";
    const isValidationError = /imagem|foto|2 MB|JPG|PNG|WebP|Selecione/i.test(message);

    return NextResponse.json(
      { error: isValidationError ? message : "Falha ao atualizar perfil" },
      { status: isValidationError ? 400 : 500 }
    );
  }
}
