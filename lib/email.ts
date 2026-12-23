

export type EmailOptions = {
  to: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  replyTo?: string;
};

export type EmailResult = { success: boolean; configured: boolean; dispatchedTo: string };

export async function sendEmailNotification({ to, subject, htmlContent, textContent, replyTo }: EmailOptions): Promise<EmailResult> {
  // Em ambiente de produção ou desenvolvimento, registra e dispara notificação por e-mail.
  // Caso RESEND_API_KEY esteja disponível, pode integrar com Resend facilmente.
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { success: false, configured: false, dispatchedTo: to };
  {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          from: `Anderson Palafoz <${process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev"}>`,
          to: [to],
          subject,
          html: htmlContent,
          text: textContent || htmlContent.replace(/<[^>]*>?/gm, ""),
          ...(replyTo ? { reply_to: replyTo } : {}),
        }),
      });

      if (!response.ok) {
        console.error("Resend API error:", response.status);
        return { success: false, configured: true, dispatchedTo: to };
      }
      return { success: true, configured: true, dispatchedTo: to };
    } catch {
      console.error("Falha ao conectar com serviço de e-mail.");
      return { success: false, configured: true, dispatchedTo: to };
    }
  }
}

export async function notifyStudentAndTeacher({
  studentEmail,
  studentName,
  teacherEmail,
  teacherName,
  subject,
  messageHtml,
}: {
  studentEmail?: string | null;
  studentName?: string | null;
  teacherEmail?: string | null;
  teacherName?: string | null;
  subject: string;
  messageHtml: string;
}) {
  const promises = [];
  if (studentEmail) {
    promises.push(
      sendEmailNotification({
        to: studentEmail,
        subject: `[Aluno] ${subject}`,
        htmlContent: `<div style="font-family:sans-serif;color:#333;line-height:1.6"><h2>Olá, ${studentName || "Aluno(a)"}!</h2>${messageHtml}<hr/><p style="font-size:16px;color:#666">Anderson Palafoz — Ensino de Inglês</p></div>`,
      })
    );
  }
  if (teacherEmail) {
    promises.push(
      sendEmailNotification({
        to: teacherEmail,
        subject: `[Professor] ${subject}`,
        htmlContent: `<div style="font-family:sans-serif;color:#333;line-height:1.6"><h2>Olá, ${teacherName || "Professor(a)"}!</h2>${messageHtml}<hr/><p style="font-size:16px;color:#666">Anderson Palafoz — Painel do Professor</p></div>`,
      })
    );
  }
  await Promise.allSettled(promises);
}

