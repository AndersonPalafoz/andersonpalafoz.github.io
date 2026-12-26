#!/usr/bin/env node
/**
 * Backup cifrado (lote 5 LGPD) — cifra/decifra um arquivo (ex.: dump do
 * Neon + tar dos buckets) com AES-256-GCM e chave derivada da senha por
 * scrypt. A senha NUNCA vai na linha de comando nem fica gravada: vem da
 * variável BACKUP_PASSPHRASE, definida por Anderson no momento do uso.
 *
 * Uso:
 *   BACKUP_PASSPHRASE=... node scripts/backup-encrypted.mjs encrypt <entrada> <saida.enc>
 *   BACKUP_PASSPHRASE=... node scripts/backup-encrypted.mjs decrypt <entrada.enc> <saida>
 *   node scripts/backup-encrypted.mjs synthetic-test
 *
 * Sem senha/destino definidos por Anderson, nenhum backup real é gerado:
 * o synthetic-test usa só dado fictício em memória para provar o roundtrip.
 * Formato: magic "APBK1" + salt(16) + iv(12) + tag(16) + ciphertext.
 * O SHA-256 do conteúdo original vai dentro do texto cifrado e é conferido
 * na decifragem (restauração só é dada como boa com checksum igual).
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const MAGIC = Buffer.from("APBK1", "utf8");

function deriveKey(passphrase, salt) {
  return scryptSync(passphrase, salt, 32, { N: 16384, r: 8, p: 1 });
}

export function encryptBuffer(plain, passphrase) {
  if (!passphrase || passphrase.length < 12) {
    throw new Error("BACKUP_PASSPHRASE ausente ou curta demais (mínimo 12 caracteres).");
  }
  const checksum = createHash("sha256").update(plain).digest();
  const payload = Buffer.concat([checksum, plain]);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv);
  const ciphertext = Buffer.concat([cipher.update(payload), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([MAGIC, salt, iv, tag, ciphertext]);
}

export function decryptBuffer(encrypted, passphrase) {
  if (!passphrase) throw new Error("BACKUP_PASSPHRASE ausente.");
  if (!encrypted.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("Arquivo não é um backup APBK1.");
  }
  const salt = encrypted.subarray(5, 21);
  const iv = encrypted.subarray(21, 33);
  const tag = encrypted.subarray(33, 49);
  const ciphertext = encrypted.subarray(49);
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(passphrase, salt), iv);
  decipher.setAuthTag(tag);
  const payload = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  const checksum = payload.subarray(0, 32);
  const plain = payload.subarray(32);
  const actual = createHash("sha256").update(plain).digest();
  if (!actual.equals(checksum)) {
    throw new Error("Checksum do backup não confere: arquivo corrompido ou senha errada.");
  }
  return plain;
}

function syntheticTest() {
  const passphrase = "senha-sintetica-de-teste-2026";
  const plain = Buffer.from(
    JSON.stringify({ synthetic: true, note: "dado fictício, nenhum dado real", rows: [1, 2, 3] }),
    "utf8",
  );
  const encrypted = encryptBuffer(plain, passphrase);
  const restored = decryptBuffer(encrypted, passphrase);
  if (!restored.equals(plain)) throw new Error("Roundtrip sintético falhou.");
  let wrongPasswordRejected = false;
  try {
    decryptBuffer(encrypted, "senha-errada-sintetica");
  } catch {
    wrongPasswordRejected = true;
  }
  if (!wrongPasswordRejected) throw new Error("Senha errada não foi rejeitada.");
  console.log(
    `synthetic-test OK: ${plain.length} bytes -> ${encrypted.length} cifrados -> restauração idêntica, checksum confere, senha errada rejeitada.`,
  );
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop());
if (isMain) {
  const [command, input, output] = process.argv.slice(2);
  try {
    if (command === "synthetic-test") {
      syntheticTest();
    } else if (command === "encrypt" && input && output) {
      const encrypted = encryptBuffer(readFileSync(input), process.env.BACKUP_PASSPHRASE);
      writeFileSync(output, encrypted);
      console.log(`Cifrado: ${input} -> ${output} (${encrypted.length} bytes).`);
    } else if (command === "decrypt" && input && output) {
      const plain = decryptBuffer(readFileSync(input), process.env.BACKUP_PASSPHRASE);
      writeFileSync(output, plain);
      console.log(`Decifrado e checksum conferido: ${input} -> ${output} (${plain.length} bytes).`);
    } else {
      console.error("Uso: backup-encrypted.mjs encrypt|decrypt <entrada> <saida> | synthetic-test");
      process.exit(2);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
