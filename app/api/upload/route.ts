import { NextResponse } from "next/server";
import { requireTeacherOrAdmin } from "@/lib/admin-auth";
import { validateAssessmentImage } from "@/lib/assessment-image";
import { uploadEducationalImage } from "@/lib/media-image";
import { uploadLearningAudio } from "@/lib/learning-storage";
import { UploadValidationError } from "@/lib/upload-content";
import { allowLimitedRequest } from "@/lib/contact-rate-limit";
import { readLimitedFormData } from "@/lib/api-body";
import { LEARNING_AUDIO_MAX_BYTES } from "@/lib/learning-storage";

export async function POST(req: Request) {
  try {
    const session = await requireTeacherOrAdmin();
    if (!session) {
      return NextResponse.json({ error: "Acesso não autorizado" }, { status: 403 });
    }
    if (!(await allowLimitedRequest("upload-user", String(session.user.id ?? session.user.email), 30))) return NextResponse.json({ error: "Muitas solicitações em pouco tempo. Tente novamente mais tarde." }, { status: 429 });

    const parsedForm = await readLimitedFormData(req, LEARNING_AUDIO_MAX_BYTES + 512 * 1024);
    if (!parsedForm.ok) return NextResponse.json({ error: parsedForm.error }, { status: parsedForm.status });
    const formData = parsedForm.formData;
    const file = formData.get("file");
    const context = String(formData.get("context") || "assessment-image");
    if (!(file instanceof File)) return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 });

    if (context === "assessment-image") {
      const imageError = validateAssessmentImage(file.type, file.size);
      if (imageError) return NextResponse.json({ error: imageError }, { status: file.size > 5 * 1024 * 1024 ? 413 : 415 });
    }

    // id do banco (conta aprovada), não o id gravado na sessão.
    const ownerId = session.user.id ?? 0;
    if (!Number.isInteger(ownerId) || ownerId <= 0) return NextResponse.json({ error: "Usuário inválido" }, { status: 401 });
    if (context === "lesson-audio") {
      const uploaded = await uploadLearningAudio(ownerId, file, "teacher-listening");
      return NextResponse.json({ success: true, url: uploaded.url, key: uploaded.objectPath, type: file.type });
    }

    const storageContext = context === "course-cover" ? "course" : context === "material" ? "material" : "assessment";
    const uploaded = await uploadEducationalImage(ownerId, file, storageContext);
    return NextResponse.json({ success: true, url: uploaded.url, key: uploaded.objectPath, type: file.type });
  } catch (err) {
    if (err instanceof UploadValidationError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("Upload error:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Erro ao realizar upload do arquivo" }, { status: 500 });
  }
}
