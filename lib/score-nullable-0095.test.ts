import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { userActivityProgress } from "@/drizzle/schema";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

// Gate tsc score null (24/12/2026): nota vazia é null, nunca 0/100 nem
// valor inventado por sequence. Schema e migração 0095 andam juntos e a
// migração entra em produção antes do código.
describe("userActivityProgress.score nullable (0095)", () => {
  it("schema declara integer nullable, não serial NOT NULL", () => {
    expect(userActivityProgress.score.columnType).toBe("PgInteger");
    expect(userActivityProgress.score.notNull).toBe(false);
    expect(userActivityProgress.score.hasDefault).toBe(false);
    expect(read("drizzle/schema.ts")).toContain('score: integer("score")');
    expect(read("drizzle/schema.ts")).not.toContain('score: serial("score")');
  });

  it("migração 0095 é idempotente e não apaga nem reescreve dados", () => {
    const sql = read(
      "drizzle/migrations/0095_user_activity_progress_score_nullable.sql",
    );
    expect(sql).toContain(
      'ALTER TABLE "userActivityProgress" ALTER COLUMN "score" DROP DEFAULT',
    );
    expect(sql).toContain(
      'ALTER TABLE "userActivityProgress" ALTER COLUMN "score" DROP NOT NULL',
    );
    expect(sql).toContain('"score" TYPE integer USING "score"::integer');
    expect(sql).toContain("pg_get_serial_sequence");
    expect(sql).toContain("DROP SEQUENCE IF EXISTS");
    // Sem perda: nada de apagar linhas/tabela nem preencher nota vazia.
    expect(sql).not.toMatch(/\bDELETE\s+FROM\b/i);
    expect(sql).not.toMatch(/\bDROP\s+TABLE\b/i);
    expect(sql).not.toMatch(/\bUPDATE\s+"userActivityProgress"/i);
    expect(sql).not.toMatch(/SET\s+"score"\s*=\s*(0|100)\b/i);
  });

  it("speaking grava nota vazia como null tipado, sem sql cru", () => {
    const attempts = read("app/api/speaking/attempts/route.ts");
    expect(attempts).toContain("score: null");
    expect(attempts).not.toContain("sql`NULL`");
  });
});
