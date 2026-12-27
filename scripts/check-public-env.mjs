#!/usr/bin/env node
/**
 * Guarda: nenhum segredo pode ir para o navegador (item 3 das 14 falhas).
 *
 * - Só dois NEXT_PUBLIC_* são permitidos, por nome exato: URL pública do
 *   site e flag de ofertas. Qualquer outro NEXT_PUBLIC_* novo quebra o CI
 *   até ser revisado e entrar na allowlist conscientemente.
 * - Nome público com cara de segredo (SECRET/KEY/TOKEN/...) é recusado
 *   sempre, mesmo se um dia entrar na allowlist por engano.
 * - Arquivo "use client" não pode ler variável de ambiente secreta.
 *
 * Não confere o painel da Vercel (variável marcada pública lá não aparece
 * no código) — isso continua no checklist manual do relatório.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const ALLOWED_PUBLIC_ENV = new Set([
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_COURSE_OFFERS_ENABLED",
]);

const SECRET_NAME_PATTERN = /(SECRET|SERVICE_ROLE|DATABASE_URL|PRIVATE|PASSWORD|API_KEY|ACCESS_TOKEN|_KEY$|_TOKEN$)/;
const SCAN_DIRS = ["app", "lib", "components", "scripts"];
const SCAN_FILES = ["proxy.ts", "next.config.ts"];
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs"]);

export function findPublicEnvViolations(filePath, content) {
  const violations = [];
  const lines = content.split("\n");
  const isClient = /^\s*["']use client["']/m.test(content.slice(0, 500));
  lines.forEach((line, index) => {
    for (const match of line.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)) {
      const name = match[0];
      if (SECRET_NAME_PATTERN.test(name) || !ALLOWED_PUBLIC_ENV.has(name)) {
        violations.push(`${filePath}:${index + 1} variável pública não permitida: ${name}`);
      }
    }
    if (isClient) {
      for (const match of line.matchAll(/process\.env\.([A-Z0-9_]+)/g)) {
        const name = match[1];
        if (!name.startsWith("NEXT_PUBLIC_") && SECRET_NAME_PATTERN.test(name)) {
          violations.push(`${filePath}:${index + 1} componente cliente lê segredo do servidor: ${name}`);
        }
      }
    }
  });
  return violations;
}

function collectFiles(root, entry, out) {
  const full = join(root, entry);
  let stat;
  try {
    stat = statSync(full);
  } catch {
    return;
  }
  if (stat.isFile()) {
    out.push(full);
    return;
  }
  for (const child of readdirSync(full)) {
    if (child === "node_modules" || child === ".next") continue;
    collectFiles(root, join(entry, child), out);
  }
}

export function scanPublicEnv(root = process.cwd()) {
  const files = [];
  for (const dir of SCAN_DIRS) collectFiles(root, dir, files);
  for (const file of SCAN_FILES) collectFiles(root, file, files);
  const violations = [];
  for (const file of files) {
    const dot = file.lastIndexOf(".");
    if (!EXTENSIONS.has(file.slice(dot))) continue;
    if (/\.test\.(ts|tsx)$/.test(file)) continue;
    const content = readFileSync(file, "utf8");
    violations.push(...findPublicEnvViolations(relative(root, file), content));
  }
  return violations;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const violations = scanPublicEnv();
  if (violations.length > 0) {
    console.error("Variável pública/segredo no cliente encontrado:");
    for (const violation of violations) console.error(`- ${violation}`);
    process.exit(1);
  }
  console.log("Verificação NEXT_PUBLIC aprovada: só URL do site e flag de ofertas são públicas.");
}
