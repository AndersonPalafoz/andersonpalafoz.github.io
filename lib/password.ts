import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined) {
  // Recusa antes do scrypt: senha gigante não vira custo de CPU no login.
  // Senhas existentes (<= 1024) continuam verificando normalmente.
  if (!storedHash || password.length > 1024) return false;
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derivedKey = scryptSync(password, salt, KEY_LENGTH);
  const storedKey = Buffer.from(key, "hex");
  return storedKey.length === derivedKey.length && timingSafeEqual(storedKey, derivedKey);
}

/**
 * Política para senha NOVA (cadastro, redefinição, troca): 12–128
 * caracteres, com letra, letra maiúscula, número e símbolo. Não força
 * troca de senhas existentes — verifyPassword não aplica esta regra.
 */
export function isPasswordAcceptable(password: string) {
  return (
    password.length >= 12 &&
    password.length <= 128 &&
    /\p{L}/u.test(password) &&
    /\p{Lu}/u.test(password) &&
    /\d/.test(password) &&
    /[^\p{L}\p{N}]/u.test(password)
  );
}

// Hash fictício (salt fixo, chave zerada) só para gastar o mesmo scrypt
// quando a conta não existe ou não tem senha: o tempo de resposta do
// login não revela se o e-mail está cadastrado.
const DUMMY_PASSWORD_HASH = `${"0".repeat(32)}:${"0".repeat(128)}`;

export function verifyPasswordOrDummy(
  password: string,
  storedHash: string | null | undefined,
) {
  return verifyPassword(password, storedHash || DUMMY_PASSWORD_HASH);
}
