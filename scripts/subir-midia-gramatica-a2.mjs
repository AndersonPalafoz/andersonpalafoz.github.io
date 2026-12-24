#!/usr/bin/env node
/**
 * Sobe os 60 itens de mídia da Gramática Prática A2 para o bucket
 * PRIVADO course-media do Supabase Storage (gabaritos em
 * gramatica-a2/gabaritos/, nunca público).
 *
 * Alternativa de terminal à rota superadmin POST /api/admin/gramatica-a2
 * (que roda na Vercel, onde as credenciais já vivem). Este script só roda
 * onde SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY estiverem no ambiente —
 * nunca cole essas credenciais em chat, arquivo ou commit.
 *
 * Uso:
 *   node scripts/subir-midia-gramatica-a2.mjs --dir <pacote-local> --dry-run
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/subir-midia-gramatica-a2.mjs --dir <pacote-local>
 *
 * <pacote-local> é a pasta que contém public/midia/gramatica-a2/... e
 * private-midia/gramatica-a2/... (campos arquivoLocal do registro).
 * --dry-run não precisa de credencial: só confere bytes+sha256 locais.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const dirIndex = args.indexOf("--dir");
const packageDir = dirIndex >= 0 ? args[dirIndex + 1] : ".";
if (!packageDir) throw new Error("Informe --dir <pacote-local>.");

const registry = JSON.parse(
  readFileSync(new URL("../lib/gramatica-a2-registro-midia.json", import.meta.url), "utf8"),
);
const CONTENT_TYPES = {
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".pdf": "application/pdf",
};

const verified = registry.map((item) => {
  const localPath = path.join(packageDir, item.arquivoLocal);
  const bytes = readFileSync(localPath);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (bytes.byteLength !== item.bytes || sha256 !== item.sha256) {
    throw new Error(`Não confere com o registro: ${item.arquivoLocal} (bytes/sha256). Nada foi enviado.`);
  }
  return { item, bytes };
});
console.log(`Registro conferido: ${verified.length}/60 itens (bytes+sha256).`);
if (dryRun) {
  for (const { item } of verified) console.log(`  ${item.objectPath} (${item.bytes} bytes)`);
  console.log("Dry-run: nada enviado.");
  process.exit(0);
}

const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceRoleKey) {
  throw new Error("Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente. Nada foi enviado.");
}
const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const bucket = "course-media";
const { data: existing, error: getError } = await supabase.storage.getBucket(bucket);
if (getError && getError.status !== 404) throw getError;
if (existing?.public) throw new Error("Bucket course-media está público; recuso subir mídia paga/gabarito.");
if (!existing) {
  const { error } = await supabase.storage.createBucket(bucket, {
    public: false,
    allowedMimeTypes: Object.values(CONTENT_TYPES),
    fileSizeLimit: `${15 * 1024 * 1024}B`,
  });
  if (error && !/already exists|duplicate/i.test(error.message)) throw error;
  const { data: created } = await supabase.storage.getBucket(bucket);
  if (!created || created.public) throw new Error("Não foi possível confirmar bucket privado.");
}

let uploaded = 0;
for (const { item, bytes } of verified) {
  const extension = path.extname(item.objectPath).toLowerCase();
  const { error } = await supabase.storage.from(bucket).upload(item.objectPath, bytes, {
    contentType: CONTENT_TYPES[extension],
    cacheControl: "3600",
    upsert: true, // conteúdo fixado por sha256 no registro: idempotente
  });
  if (error) throw new Error(`Falha em ${item.objectPath}: ${error.message}`);
  uploaded += 1;
  console.log(`[${uploaded}/60] ${item.objectPath}`);
}
console.log(`Concluído: ${uploaded}/60 itens no bucket privado ${bucket}.`);
