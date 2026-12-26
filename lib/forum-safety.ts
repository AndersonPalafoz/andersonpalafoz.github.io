export const FORUM_CATEGORIES = ["Gramática", "Pronúncia", "Dicas", "Vocabulário"] as const;

export type ForumRisk = { level: "alto" | "medio"; reasons: string[] };

const PATTERNS: Array<[RegExp, string, "alto" | "medio"]> = [
  [/(\+?55[\s-]?)?\(?\d{2}\)?[\s-]?9?\d{4}[\s-]?\d{4}/, "possível telefone", "alto"],
  [/[\w.+-]+@[\w-]+\.[\w.]+/, "e-mail no texto", "alto"],
  [/whats\s?app|telegram|instagram|@[a-z0-9_.]{3,}/i, "contato externo", "alto"],
  [/https?:\/\/|www\./i, "link externo", "medio"],
  [/\b(rua|avenida|av\.|bairro|cep|endereço|moro em|minha casa)\b/i, "possível endereço/localização", "alto"],
  [/\b(minha escola|colégio|estudo no|estudo na)\b/i, "possível escola identificável", "medio"],
  [/\b(tenho \d{1,2} anos|menor de idade|meus pais|foto minha|manda foto|segredo|não conta)\b/i, "possível menor ou pedido de segredo/foto", "alto"],
];

export function assessForumRisk(text: string): ForumRisk | null {
  const reasons: string[] = [];
  let level: "alto" | "medio" = "medio";
  for (const [pattern, label, severity] of PATTERNS) {
    if (pattern.test(text)) {
      reasons.push(label);
      if (severity === "alto") level = "alto";
    }
  }
  return reasons.length ? { level, reasons } : null;
}

export function maskEmail(email: string | null | undefined): string {
  if (!email) return "e-mail não informado";
  const [local, domain] = email.split("@");
  if (!domain) return "e-mail mascarado";
  return `${local.slice(0, 2)}•••@${domain}`;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export const REPORT_REASONS = [
  "Dado pessoal ou contato externo",
  "Ofensa, assédio ou bullying",
  "Conteúdo impróprio para menores",
  "Spam ou propaganda",
  "Outro motivo",
] as const;
