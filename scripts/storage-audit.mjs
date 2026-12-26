#!/usr/bin/env node
// Auditoria de armazenamento: quotas, duplicados por hash e arquivos grandes.
// Uso: node scripts/storage-audit.mjs [--json]  (exit 1 se quota estourar)
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const PUBLIC_QUOTA = 25 * 1024 * 1024;
const FILE_QUOTA = 2 * 1024 * 1024;
const roots = ["public"];
const files = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path);
    else files.push({ path: relative(".", path), size: st.size,
      hash: createHash("sha256").update(readFileSync(path)).digest("hex") });
  }
}
for (const r of roots) { try { walk(r); } catch {} }
const total = files.reduce((s, f) => s + f.size, 0);
const byHash = new Map();
for (const f of files) byHash.set(f.hash, [...(byHash.get(f.hash) ?? []), f.path]);
const duplicates = [...byHash.values()].filter((v) => v.length > 1);
const oversized = files.filter((f) => f.size > FILE_QUOTA);
const level = total >= PUBLIC_QUOTA * 0.85 ? "parar-midia-nova"
  : total >= PUBLIC_QUOTA * 0.7 ? "agir" : total >= PUBLIC_QUOTA * 0.5 ? "alertar" : "ok";
const report = { publicBytes: total, publicQuotaBytes: PUBLIC_QUOTA,
  publicPercent: +(100 * total / PUBLIC_QUOTA).toFixed(1), level,
  fileCount: files.length, duplicates, oversized,
  largest: [...files].sort((a, b) => b.size - a.size).slice(0, 10).map(({path, size}) => ({path, size})) };
if (process.argv.includes("--json")) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`public/: ${(total/1048576).toFixed(2)} MB de ${(PUBLIC_QUOTA/1048576).toFixed(0)} MB (${report.publicPercent}%) — ${level}`);
  console.log(`arquivos: ${files.length}; duplicados: ${duplicates.length}; acima de 2 MB: ${oversized.length}`);
  for (const f of report.largest) console.log(`  ${(f.size/1024).toFixed(0)} KB  ${f.path}`);
}
process.exit(total > PUBLIC_QUOTA || oversized.length ? 1 : 0);
