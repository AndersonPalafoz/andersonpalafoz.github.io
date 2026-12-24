// Aplica a migração 0095 (userActivityProgress.score integer nullable)
// no Neon de produção. Uso:
//   NEON_DATABASE_URL=... node scripts/apply-0095-score-nullable.mjs
// A URL vem só do ambiente e nunca é impressa. Antes de rodar, registre
// o ponto de restauração (branch/PITR gratuito do Neon) — o script
// imprime o instante UTC pré-migração para esse registro. Idempotente:
// rodar de novo é no-op. Nenhum dado é apagado ou reescrito.
import { readFileSync } from "node:fs";
import { join } from "node:path";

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
    "drizzle/migrations/0095_user_activity_progress_score_nullable.sql",
  ),
  "utf8",
);

// Neon serverless HTTP: evita socket Postgres direto (bloqueado/resetado
// em alguns ambientes) e mantém a URL só no header, nunca impressa.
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
  if (!res.ok) throw new Error(`Neon HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).rows;
}
async function neonTransaction(queries) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "Neon-Connection-String": connectionString,
    },
    body: JSON.stringify({ queries: queries.map((query) => ({ query, params: [] })) }),
  });
  if (!res.ok) throw new Error(`Neon HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function columnState(label) {
  const [column] = await neonQuery(`
    select data_type, is_nullable, column_default
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'userActivityProgress'
      and column_name = 'score'
  `);
  const [{ seq }] = await neonQuery(
    `select pg_get_serial_sequence('"userActivityProgress"', 'score') as seq`,
  );
  const [counts] = await neonQuery(`
    select count(*)::int as total,
           count(*) filter (where "score" is null)::int as score_null
    from "userActivityProgress"
  `);
  console.log(label, JSON.stringify({ column, sequence: seq, counts }));
  return { column, seq, counts };
}

try {
  console.log("restore_point_utc:", new Date().toISOString());
  const before = await columnState("antes:");
  const statements = migration
    .split("--> statement-breakpoint")
    .map((statement) =>
      statement
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim(),
    )
    .filter(Boolean);
  await neonTransaction(statements);
  const after = await columnState("depois:");
  if (
    after.column?.data_type !== "integer" ||
    after.column?.is_nullable !== "YES" ||
    after.column?.column_default !== null ||
    after.seq !== null
  ) {
    throw new Error("0095: coluna score fora do estado esperado");
  }
  if (after.counts.total !== before.counts.total) {
    throw new Error("0095: total de linhas mudou — investigar");
  }
  console.log("0095 aplicada e conferida: score integer nullable, sem default/sequence, linhas intactas.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
