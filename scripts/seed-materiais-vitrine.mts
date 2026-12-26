/**
 * Seed idempotente da vitrine pública de Materiais para a tabela
 * `materials` (fonte única vitrine × biblioteca professor/admin).
 *
 * NÃO roda em produção por conta própria: sem `--apply` é só dry-run
 * (imprime o plano, não escreve nada, nem precisa de banco). Aplicar
 * exige, ao mesmo tempo:
 *   --apply
 *   --instructor-email=<e-mail do professor dono dos itens>
 *   --confirmar="importar os 10 materiais da vitrine para o banco"
 * e NEON_DATABASE_URL (ou DATABASE_URL) no ambiente.
 *
 * Idempotência: identidade é o título exato do catálogo
 * (lib/materiais-vitrine-catalogo.ts). Rodar de novo atualiza os campos
 * do catálogo na mesma linha (sem duplicar), restaura item que estiver
 * na lixeira e preserva downloads e IDs do Stripe. Se houver mais de uma
 * linha com o mesmo título, aborta sem escrever — resolver a duplicidade
 * no gerenciador antes.
 *
 * Pago entra sem `fileUrl` e não-baixável: o PDF pago não passa a ser
 * servido pelo banco; entrega continua pelo WhatsApp/e-mail e o checkout
 * avulso recusa material sem arquivo. Preços são os já publicados.
 */
import { MATERIAIS_VITRINE, linhaSeedDoItem } from "../lib/materiais-vitrine-catalogo";

const FRASE_CONFIRMACAO = "importar os 10 materiais da vitrine para o banco";
const apply = process.argv.includes("--apply");
const instructorEmail = process.argv
  .find((arg) => arg.startsWith("--instructor-email="))
  ?.slice("--instructor-email=".length)
  .trim()
  .toLowerCase();
const confirmacao = process.argv
  .find((arg) => arg.startsWith("--confirmar="))
  ?.slice("--confirmar=".length)
  .trim();

function plano(instructorId: number) {
  return MATERIAIS_VITRINE.map((item) => ({ slug: item.slug, ...linhaSeedDoItem(item, instructorId) }));
}

async function main() {
  if (!apply) {
    console.log(JSON.stringify({
      mode: "dry-run",
      status: "ready",
      total: MATERIAIS_VITRINE.length,
      nota: "Nada foi escrito. Para aplicar: --apply --instructor-email=<e-mail> --confirmar=\"" + FRASE_CONFIRMACAO + "\" com NEON_DATABASE_URL no ambiente.",
      itens: plano(0).map(({ instructorId: _ignorado, ...item }) => item),
    }, null, 2));
    return;
  }

  if (!process.env.NEON_DATABASE_URL && !process.env.DATABASE_URL) {
    console.error(JSON.stringify({ mode: "apply", status: "blocked", reason: "NEON_DATABASE_URL ou DATABASE_URL não configurada" }));
    process.exitCode = 1;
    return;
  }
  if (!instructorEmail) {
    console.error(JSON.stringify({ mode: "apply", status: "blocked", reason: "--instructor-email=<e-mail do professor> é obrigatório (escopo da biblioteca do professor é por autoria)" }));
    process.exitCode = 1;
    return;
  }
  if (confirmacao !== FRASE_CONFIRMACAO) {
    console.error(JSON.stringify({ mode: "apply", status: "blocked", reason: `Confirmação ausente ou diferente. Use --confirmar="${FRASE_CONFIRMACAO}"` }));
    process.exitCode = 1;
    return;
  }

  const [{ db }, { materials, users }, { eq, inArray }] = await Promise.all([
    import("@/lib/db"),
    import("@/drizzle/schema"),
    import("drizzle-orm"),
  ]);

  const [instructor] = await db
    .select({ id: users.id, role: users.role, deletedAt: users.deletedAt })
    .from(users)
    .where(eq(users.email, instructorEmail))
    .limit(1);
  if (!instructor || instructor.deletedAt || !["professor", "admin", "super_admin"].includes(instructor.role ?? "")) {
    console.error(JSON.stringify({ mode: "apply", status: "blocked", reason: "Professor/admin não encontrado para o e-mail informado (ou conta excluída/sem papel de equipe)" }));
    process.exitCode = 1;
    return;
  }

  const titulos = MATERIAIS_VITRINE.map((item) => item.titulo);
  const existentes = await db
    .select({ id: materials.id, title: materials.title, deletedAt: materials.deletedAt })
    .from(materials)
    .where(inArray(materials.title, titulos));
  const duplicados = titulos.filter((titulo) => existentes.filter((linha) => linha.title === titulo).length > 1);
  if (duplicados.length > 0) {
    console.error(JSON.stringify({ mode: "apply", status: "blocked", reason: "Mais de uma linha com o mesmo título; resolver a duplicidade antes do seed", duplicados }));
    process.exitCode = 1;
    return;
  }

  const resultado: Array<{ titulo: string; acao: "inserido" | "atualizado" | "restaurado-e-atualizado"; id: number }> = [];
  await db.transaction(async (tx) => {
    for (const item of MATERIAIS_VITRINE) {
      const valores = linhaSeedDoItem(item, instructor.id);
      const existente = existentes.find((linha) => linha.title === item.titulo);
      if (!existente) {
        const [inserido] = await tx.insert(materials).values(valores).returning({ id: materials.id });
        resultado.push({ titulo: item.titulo, acao: "inserido", id: inserido.id });
      } else {
        await tx
          .update(materials)
          .set({ ...valores, deletedAt: null, updatedAt: new Date() })
          .where(eq(materials.id, existente.id));
        resultado.push({
          titulo: item.titulo,
          acao: existente.deletedAt ? "restaurado-e-atualizado" : "atualizado",
          id: existente.id,
        });
      }
    }
  });

  console.log(JSON.stringify({ mode: "apply", status: "done", total: resultado.length, itens: resultado }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ mode: apply ? "apply" : "dry-run", status: "error", reason: error instanceof Error ? error.message : "erro desconhecido" }));
  process.exitCode = 1;
});
