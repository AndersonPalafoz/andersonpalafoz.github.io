import { escapeHtml } from "./html-escape";

export interface StudentProgressExportItem {
  name: string | null;
  email: string | null;
  enrollmentsCount: number;
  approvalStatus: string;
}

/**
 * HTML imprimível do relatório de progresso (exportação "PDF" do professor).
 *
 * Nome/e-mail/status são dados controlados pelo aluno: TODOS passam por
 * `escapeHtml` antes de entrar na string que vai para `document.write` na
 * janela de impressão. Sem isso, um nome com `<img onerror=...>` executava
 * script na origem do site com a sessão do professor/admin que exportava
 * (XSS armazenado, auditoria de 26/12/2026).
 */
export function buildProgressExportHtml(
  students: StudentProgressExportItem[],
  issuedAt: Date = new Date(),
): string {
  const rows = students
    .map(
      (s) =>
        `<tr><td>${escapeHtml(s.name || "Sem nome")}</td><td>${escapeHtml(s.email)}</td><td>${escapeHtml(s.approvalStatus)}</td><td>${escapeHtml(s.enrollmentsCount)}</td></tr>`,
    )
    .join("");
  return `
      <!doctype html>
      <html>
        <head>
          <title>Relatório de Progresso dos Alunos - Anderson Palafoz</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 32px; color: #333; }
            h1 { color: #D62828; border-bottom: 2px solid #D62828; padding-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; margin-top: 24px; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: left; font-size: 16px; }
            th { background: #f3f4f6; color: #111; }
            .footer { margin-top: 32px; font-size: 16px; color: #666; border-top: 1px solid #eee; padding-top: 12px; }
          </style>
        </head>
        <body>
          <h1>Relatório Oficial de Progresso dos Alunos</h1>
          <p>Anderson Palafoz · Emitido em ${escapeHtml(issuedAt.toLocaleString("pt-BR"))}</p>
          <table>
            <thead>
              <tr><th scope="col">Aluno</th><th scope="col">E-mail</th><th scope="col">Status</th><th scope="col">Cursos Matriculados</th></tr>
            </thead>
            <tbody>
              ${rows || "<tr><td colspan='4'>Nenhum aluno encontrado.</td></tr>"}
            </tbody>
          </table>
          <div class="footer">Documento oficial gerado para acompanhamento acadêmico.</div>
          <script>window.print()</script>
        </body>
      </html>
    `;
}
