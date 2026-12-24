import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Contrato A3 (auditoria 24/12/2026): mensagem direta só para
 * professor/administração ou vínculo de turma, com rate limit, tetos,
 * HTML do e-mail escapado e sem o corpo da mensagem no e-mail.
 */
const source = readFileSync(resolve(process.cwd(), "app/api/messages/route.ts"), "utf8");
const post = source.slice(source.indexOf("export async function POST"));

describe("A3 — mensagens diretas", () => {
  it("restringe o destinatário a professor/admin ou vínculo de turma", () => {
    expect(source).toContain("isTeacherOrAdminRole(recipient.role)");
    expect(source).toContain("hasMessageBond(sender, recipient)");
    expect(source).toContain("courseOfferStudents");
    expect(source).toContain("externalStudents");
    expect(post).toContain('recipient.approvalStatus !== "approved"');
    expect(post).toContain("recipient.deletedAt");
    expect(post).toContain("receiverId === sender.id");
  });

  it("tem rate limit por usuário e tetos de assunto/corpo/corpo JSON", () => {
    expect(post).toContain('allowLimitedRequest("direct-message-user"');
    expect(post).toContain("429");
    expect(source).toContain("MAX_SUBJECT_LENGTH = 200");
    expect(source).toContain("MAX_MESSAGE_LENGTH = 5_000");
    expect(post).toContain("readLimitedJsonObject");
    // body não-string não quebra com 500: vira "" e cai na validação.
    expect(post).toContain('typeof parsed.value.body === "string"');
    expect(post).not.toContain("body.trim().length < 5");
  });

  it("escapa o HTML do e-mail e não inclui o corpo da mensagem", () => {
    expect(source).toContain("function escapeHtml");
    expect(post).toContain("escapeHtml(senderName)");
    expect(post).toContain("escapeHtml(subject)");
    const emailBlock = post.slice(post.indexOf("sendEmailNotification"));
    expect(emailBlock).not.toContain("${body}");
    expect(emailBlock).not.toContain("white-space: pre-wrap");
    expect(emailBlock).toContain("o texto não vai neste e-mail");
  });
});
