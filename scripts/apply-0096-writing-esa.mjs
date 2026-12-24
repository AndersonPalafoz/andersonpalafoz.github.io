// Aplica a migração 0096 (Writing + ESA, aditiva/idempotente) no Neon.
// Uso (URL só do ambiente, nunca impressa nem salva em arquivo):
//   NEON_DATABASE_URL=... node scripts/apply-0096-writing-esa.mjs          # preflight read-only
//   NEON_DATABASE_URL=... node scripts/apply-0096-writing-esa.mjs --apply  # aplica
// Ordem do gate: branch Neon primeiro (conferir), depois produção, só então
// publicar o código. Registre o restore_point_utc impresso (PITR/branch).
// O ALTER TYPE roda separado, antes da transação com o restante do SQL.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const apply = process.argv.includes("--apply");
const connectionString =
  process.env.NEON_DATABASE_URL || process.env.DATABASE_URL;
if (
  !connectionString?.startsWith("postgres://") &&
  !connectionString?.startsWith("postgresql://")
) {
  throw new Error(
    "NEON_DATABASE_URL (or DATABASE_URL) is not a PostgreSQL URL",
  );
}

const migration = readFileSync(
  join(
    process.cwd(),
    "docs/migrations-pendentes/0096_fases4_6_writing_esa.sql",
  ),
  "utf8",
);

// Neon serverless HTTP (mesmo mecanismo da 0095): URL só no header.
const endpoint = `https://${new URL(connectionString).hostname}/sql`;
async function neonQuery(query, params = []) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "Neon-Connection-String": connectionString,
    },
    body: JSON.stringify({ query, params }),
  });
  if (!res.ok)
    throw new Error(
      `Neon HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`,
    );
  return (await res.json()).rows;
}
async function neonTransaction(queries) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "Neon-Connection-String": connectionString,
    },
    body: JSON.stringify({
      queries: queries.map(query => ({ query, params: [] })),
    }),
  });
  if (!res.ok)
    throw new Error(
      `Neon HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`,
    );
  return res.json();
}

async function state(label) {
  const [enumRow] = await neonQuery(`
    select coalesce(json_agg(e.enumlabel order by e.enumsortorder), '[]') as values
    from pg_type t join pg_enum e on e.enumtypid = t.oid
    where t.typname = 'activity_type'`);
  const columns = await neonQuery(`
    select table_name, column_name, data_type, is_nullable
    from information_schema.columns
    where table_schema = 'public'
      and ((table_name = 'activities' and column_name in ('esaStage','lessonId','metadata'))
        or (table_name = 'lessons' and column_name in ('esaStage','reflectionPrompt','evidenceConfig'))
        or table_name = 'writing_attempts')
    order by table_name, ordinal_position`);
  const [counts] = await neonQuery(`
    select (select count(*)::int from "activities") as activities,
           (select count(*)::int from "lessons") as lessons,
           (select count(*)::int from "activities"
             where "metadata" ? 'lessonId'
               and ("metadata" ->> 'lessonId') ~ '^[0-9]{1,9}$'
               and exists (select 1 from "lessons" l
                           where l."id" = ("metadata" ->> 'lessonId')::integer)
           ) as backfill_lesson_candidates,
           (select count(*)::int from "activities"
             where ("metadata" ->> 'esaStage') in ('engage','study','activate')
           ) as backfill_esa_candidates,
           (select count(*)::int from "activities"
             where "metadata" ? 'lessonId'
               and ("metadata" ->> 'lessonId') ~ '^[0-9]{10,}$'
           ) as oversized_lesson_ids`);
  const hasWriting = columns.some(c => c.table_name === "writing_attempts");
  let writingAttempts = null;
  if (hasWriting) {
    const [row] = await neonQuery(
      `select count(*)::int as total from "writing_attempts"`,
    );
    writingAttempts = row.total;
  }
  const hasLessonId = columns.some(
    c => c.table_name === "activities" && c.column_name === "lessonId",
  );
  let linked = null;
  if (hasLessonId) {
    const [row] = await neonQuery(
      `select count(*)::int as total from "activities" where "lessonId" is not null`,
    );
    linked = row.total;
  }
  const snapshot = {
    enum_activity_type: enumRow.values,
    columns,
    counts,
    writing_attempts_total: writingAttempts,
    activities_with_lessonId: linked,
  };
  console.log(label, JSON.stringify(snapshot));
  return snapshot;
}

try {
  console.log("restore_point_utc:", new Date().toISOString());
  console.log("mode:", apply ? "apply" : "preflight-read-only");
  const before = await state("antes:");
  if (before.counts.oversized_lesson_ids > 0) {
    throw new Error(
      "0096: metadata.lessonId com 10+ dígitos — cast para integer falharia; investigar antes",
    );
  }
  if (!apply) {
    console.log(
      "Preflight OK (nada aplicado). Re-rode com --apply na branch Neon, confira, depois em produção.",
    );
    process.exit(0);
  }

  const statements = migration
    .split("\n")
    .filter(line => !line.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map(s => s.trim())
    .filter(Boolean);
  const alterType = statements.filter(s =>
    /^ALTER TYPE/i.test(s),
  );
  const rest = statements.filter(s => !/^ALTER TYPE/i.test(s));
  if (alterType.length !== 1 || rest.length === 0) {
    throw new Error("0096: SQL inesperado — abortando sem aplicar");
  }
  // 1) Enum separado (fora da transação que consome o restante).
  for (const stmt of alterType) await neonQuery(stmt);
  // 2) Restante numa transação única: ou entra tudo, ou nada.
  await neonTransaction(rest);

  const after = await state("depois:");
  const col = (t, c) =>
    after.columns.find(x => x.table_name === t && x.column_name === c);
  const expected = [
    ["activities", "esaStage"],
    ["activities", "lessonId"],
    ["lessons", "esaStage"],
    ["lessons", "reflectionPrompt"],
    ["lessons", "evidenceConfig"],
    ["writing_attempts", "id"],
    ["writing_attempts", "userId"],
    ["writing_attempts", "activityId"],
    ["writing_attempts", "score"],
  ];
  for (const [t, c] of expected) {
    if (!col(t, c)) throw new Error(`0096: faltou ${t}.${c}`);
  }
  if (!after.enum_activity_type.includes("writing")) {
    throw new Error("0096: enum activity_type sem 'writing'");
  }
  if (col("writing_attempts", "score").is_nullable !== "YES") {
    throw new Error("0096: writing_attempts.score deveria ser nullable");
  }
  if (
    after.counts.activities !== before.counts.activities ||
    after.counts.lessons !== before.counts.lessons
  ) {
    throw new Error("0096: total de activities/lessons mudou — investigar");
  }
  if (
    before.writing_attempts_total !== null &&
    after.writing_attempts_total !== before.writing_attempts_total
  ) {
    throw new Error("0096: total de writing_attempts mudou — investigar");
  }
  console.log(
    "0096 aplicada e conferida: enum writing, colunas ESA/lessonId/evidenceConfig, writing_attempts, linhas intactas.",
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
