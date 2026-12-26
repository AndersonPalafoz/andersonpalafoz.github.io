import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  RETENTION,
  isRequestOverdue,
  isTombstoneOpenId,
  isWithinRetention,
  parseStorageTarget,
  requestAckDueAt,
  requestDueAt,
  scrubIdentifiers,
  tombstoneOpenId,
  uniqueStorageTargets,
} from "./lgpd-policy";
// @ts-expect-error script .mjs sem tipos
import { decryptBuffer, encryptBuffer } from "../scripts/backup-encrypted.mjs";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("lote 5 — prazos da política executáveis", () => {
  it("mantém os prazos publicados (certificado/fiscal 5 anos, SLA 15 dias)", () => {
    expect(RETENTION.certificateYears).toBe(5);
    expect(RETENTION.fiscalYears).toBe(5);
    expect(RETENTION.speakingAfterFeedbackMonths).toBe(12);
    expect(RETENTION.accessLogMonths).toBe(6);
    expect(RETENTION.requestResponseDays).toBe(15);
  });

  it("retenção de 5 anos: dentro fica, vencido sai, sem data não apaga por chute", () => {
    const now = new Date("2026-12-26T12:00:00Z");
    expect(isWithinRetention(new Date("2022-01-01T00:00:00Z"), 5, now)).toBe(true);
    expect(isWithinRetention(new Date("2021-12-01T00:00:00Z"), 5, now)).toBe(false);
    expect(isWithinRetention(null, 5, now)).toBe(true);
  });

  it("SLA: resposta em 15 dias corridos e confirmação em 2 dias úteis", () => {
    const friday = new Date("2026-12-25T12:00:00"); // sexta
    expect(requestDueAt(friday).getDate()).toBe(9); // 9 de janeiro
    const ack = requestAckDueAt(friday);
    expect(ack.getDay()).toBe(2); // terça (seg+ter = 2 dias úteis)
  });

  it("pedido aberto vencido é detectado; concluído não", () => {
    const now = new Date("2026-12-26T12:00:00Z");
    const dueAt = new Date("2026-12-20T12:00:00Z");
    expect(isRequestOverdue({ status: "received", dueAt }, now)).toBe(true);
    expect(isRequestOverdue({ status: "completed", dueAt }, now)).toBe(false);
  });
});

describe("lote 5 — anonimização e túmulo", () => {
  it("scrub remove nome/e-mail/CPF formatado e só dígitos", () => {
    const text = "Aluno Maria Silva (maria@exemplo.com, CPF 123.456.789-00 / 12345678900) excluído";
    const scrubbed = scrubIdentifiers(text, ["Maria Silva", "maria@exemplo.com", "123.456.789-00"]);
    expect(scrubbed).not.toContain("Maria Silva");
    expect(scrubbed).not.toContain("maria@exemplo.com");
    expect(scrubbed).not.toContain("12345678900");
  });

  it("openId de túmulo é reconhecível e restauração é recusada no código", () => {
    expect(isTombstoneOpenId(tombstoneOpenId(7, "abc"))).toBe(true);
    expect(isTombstoneOpenId("google:123")).toBe(false);
    expect(read("lib/db.ts")).toContain("isTombstoneOpenId(user.openId)");
  });
});

describe("lote 5 — inventário de buckets", () => {
  it("resolve URL pública, bucket/caminho e caminho puro; recusa externo", () => {
    expect(
      parseStorageTarget(
        "https://xyz.supabase.co/storage/v1/object/public/profile-avatars/users/7/a.jpg",
        { supabaseOrigin: "https://xyz.supabase.co" },
      ),
    ).toEqual({ bucket: "profile-avatars", objectPath: "users/7/a.jpg" });
    expect(parseStorageTarget("learning-audio/student-attempt/7/a.webm")).toEqual({
      bucket: "learning-audio",
      objectPath: "student-attempt/7/a.webm",
    });
    expect(parseStorageTarget("users/7/courses/3/a.pdf", { defaultBucket: "certificates" })).toEqual({
      bucket: "certificates",
      objectPath: "users/7/courses/3/a.pdf",
    });
    expect(parseStorageTarget("https://drive.google.com/file/d/abc")).toBeNull();
    expect(parseStorageTarget("https://evil.example/storage/v1/object/public/certificates/a.pdf", {
      supabaseOrigin: "https://xyz.supabase.co",
    })).toBeNull();
    expect(parseStorageTarget("../segredo", { defaultBucket: "certificates" })).toBeNull();
  });

  it("deduplica alvos", () => {
    expect(uniqueStorageTargets([
      { bucket: "certificates", objectPath: "a.pdf" },
      { bucket: "certificates", objectPath: "a.pdf" },
      null,
    ])).toHaveLength(1);
  });
});

describe("lote 5 — backup cifrado só sintético", () => {
  it("roundtrip com checksum e senha errada rejeitada", () => {
    const plain = Buffer.from("dado sintético de teste", "utf8");
    const encrypted = encryptBuffer(plain, "senha-sintetica-de-teste");
    expect(encrypted.includes(plain)).toBe(false);
    expect(decryptBuffer(encrypted, "senha-sintetica-de-teste").equals(plain)).toBe(true);
    expect(() => decryptBuffer(encrypted, "senha-errada-sintetica")).toThrow();
    expect(() => encryptBuffer(plain, "curta")).toThrow();
  });
});

describe("lote 5 — contratos de exclusão/retenção/política", () => {
  const db = read("lib/db.ts");

  it("exclusão cobre tabelas que antes sobravam e retém o mínimo legal", () => {
    for (const fragment of [
      "delete(schema.writingAttempts)",
      "delete(schema.contactMessages)",
      "delete(schema.articleComments)",
      "update(schema.externalStudents)",
      "update(schema.courseOfferStudents)",
      "update(schema.eventLogs)",
      "update(schema.adminAuditLogs)",
      "update(schema.adminActivityLogs)",
      "recipientEmail: null",
      "recipientCpf: null",
      "certificateUrl: null",
      "signedPdfUrl: null",
      "note: null",
      "tombstoneOpenId(id",
      "storageTargets",
    ]) {
      expect(db, fragment).toContain(fragment);
    }
    // Não apaga mais certificado/compra incondicionalmente.
    expect(db).not.toContain("delete(schema.certificates).where(eq(schema.certificates.userId, id))");
    expect(db).not.toContain("delete(schema.coursePurchases).where(eq(schema.coursePurchases.userId, id))");
  });

  it("auditoria pós-exclusão nasce anonimizada nas rotas admin", () => {
    const route = read("app/api/admin/users/route.ts");
    expect(route).toContain("deleteUserWithStorage");
    expect(route).toContain("targetName: null");
    expect(route).toContain("targetEmail: null");
  });

  it("cron diário gratuito agendado e rota fail-closed sem CRON_SECRET", () => {
    const vercel = JSON.parse(read("vercel.json"));
    expect(vercel.crons).toEqual([{ path: "/api/scheduled/retention", schedule: "0 6 * * *" }]);
    const route = read("app/api/scheduled/retention/route.ts");
    expect(route).toContain("CRON_SECRET");
    expect(route).toContain("timingSafeEqual");
    expect(route).toContain("if (!secret) return false");
  });

  it("job de retenção cobre as categorias da política", () => {
    const job = read("lib/retention-job.ts");
    for (const fragment of [
      "speakingAttempts",
      "contactMessages",
      "ipAddress: null",
      "teacherZipExports",
      "certificates",
      "coursePurchases",
      "manualPayments",
      "deleteUserWithStorage",
      "processStorageDeletionQueue",
      "alertOverdueLgpdRequests",
    ]) {
      expect(job, fragment).toContain(fragment);
    }
  });

  it("política honesta sobre backup pendente, sem prometer sobrescrita", () => {
    const policy = read("app/politica-privacidade/page.tsx");
    expect(policy).toContain("não existe backup externo cifrado");
    expect(policy).not.toContain("backups) são sobrescritas");
    expect(policy).toContain("rotina automática diária");
    expect(policy).toContain("número de protocolo");
  });

  it("exportação do titular inclui writing/mensagens/fórum/pagamentos", () => {
    const route = read("app/api/user/export/route.ts");
    for (const fragment of ["writingAttempts", "directMessages", "forumPosts", "manualPayments", "truncated"]) {
      expect(route, fragment).toContain(fragment);
    }
  });

  it("pedido de exclusão registra trilha com protocolo e prazos", () => {
    const route = read("app/api/user/delete-request/route.ts");
    expect(route).toContain("createOrGetOpenDeletionRequest");
    expect(route).toContain("protocol: lgpdRequest.id");
    expect(route).toContain("export async function GET");
  });
});
