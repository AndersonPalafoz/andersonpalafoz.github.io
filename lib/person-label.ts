/**
 * Rótulo de pessoa em seletor: homônimos precisam se distinguir.
 * "Maria Silva" sozinho não diz qual Maria; com e-mail, diz.
 */
export function personOptionLabel(person: {
  id?: number | null;
  name?: string | null;
  email?: string | null;
}): string {
  const name = person.name?.trim();
  const email = person.email?.trim();
  if (name && email && name.toLowerCase() !== email.toLowerCase()) {
    return `${name} — ${email}`;
  }
  if (name) return name;
  if (email) return email;
  return person.id ? `Usuário #${person.id}` : "Sem nome";
}
