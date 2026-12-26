import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8");

describe("erro de carga não vira vazio", () => {
  it("materiais (professor e admin) têm erro com retry, inclusive lixeira e ofertas", () => {
    const manager = read("components/materials-manager.tsx");
    expect(manager).toContain("trashError");
    expect(manager).toContain("offersError");
    expect(manager).toContain("Isso não quer dizer que ela esteja vazia");
    expect(manager).toContain("Tentar novamente");
    expect(manager).not.toContain('console.error("Erro ao carregar lixeira de materiais:"');
  });

  it("materiais: contador não nasce zerado nem some em erro de recarga", () => {
    const manager = read("components/materials-manager.tsx");
    // Lixeira começa carregando: contador "—", não 0, antes da 1ª carga.
    expect(manager).toContain("useState(true)");
    expect(manager).toContain("loadingTrash");
    // Erro depois de carga boa mantém lista/contador do mesmo filtro.
    expect(manager).toContain("materialsLoadedFilter");
    expect(manager).toContain("materialsLoadedFilter === offerFilter");
    expect(manager).toContain('(loading || error) && !materialsLoaded ? "—" : materials.length');
    expect(manager).toContain('(loadingTrash || trashError) && !trashLoaded ? "—" : trashMaterials.length');
    expect(manager).toContain("pode estar desatualizada");
    // Vazio obsoleto + erro não vira "nenhum material cadastrado".
    expect(manager).toContain("materials.length === 0 && error");
    expect(manager).toContain("trashMaterials.length === 0 && trashError");
  });

  it("liberação: contador e botão não fingem estado em erro/sem seleção", () => {
    const page = read("app/admin/liberacao-acesso/page.tsx");
    expect(page).toContain('loadError && !loadedOnce ? "—"');
    expect(page).toContain("const canSubmit");
    expect(page).toContain("disabled={!canSubmit}");
    expect(page).toContain("Falta selecionar o aluno aprovado.");
    expect(page).toContain("Recarregue os dados antes de liberar");
    expect(page).toContain("maxLength={500}");
  });

  it("tarefas do professor avisam quando o filtro de ofertas falha", () => {
    const tarefas = read("app/professor/tarefas/page.tsx");
    expect(tarefas).toContain("offersError");
    expect(tarefas).toContain("o filtro de oferta é que ficou indisponível");
    expect(tarefas).toContain("filteredActivities.length === 0");
  });

  it("provas do admin não mostram vazio nem salvam quando a carga falha", () => {
    const avaliacoes = read("app/admin/avaliacoes/page.tsx");
    expect(avaliacoes).toContain("loadError");
    expect(avaliacoes).toContain("Isso não quer dizer que não haja prova cadastrada");
    expect(avaliacoes).toContain("activities.length === 0 && !loadError");
    expect(avaliacoes).toContain("(Boolean(loadError) && !loadedOnce) || courses.length === 0");
  });
});

describe("privacidade, speaking e calendário honestos", () => {
  it("política menciona CPF, telefone, nascimento, anotações admin, CSV de speaking e Stripe com retenção por categoria", () => {
    const privacidade = read("app/politica-privacidade/page.tsx");
    for (const trecho of [
      "CPF",
      "telefone/WhatsApp",
      "Data de nascimento",
      "anotações administrativas e pedagógicas",
      "exportações internas em CSV ou planilha",
      "O áudio de Speaking e a transcrição não vão nesses arquivos",
      "identificadores e comprovantes recebidos do Stripe/Pix",
      "Até 5 anos após a transação",
      "são eliminados nos prazos da seção 12",
    ]) {
      expect(privacidade).toContain(trecho);
    }
  });

  it("speaking sem atividade não promete correção e calendário não fala jargão", () => {
    const speaking = read("app/dashboard/speaking/page.tsx");
    expect(speaking).toContain("não há gravação para enviar nem correção para prometer");
    const calendario = read("app/dashboard/calendario/page.tsx");
    for (const jargao of ["persistidos no banco", "Registros do banco", "dados reais", "console.developers.google.com"]) {
      expect(calendario).not.toContain(jargao);
    }
    expect(calendario).toContain("Prazos das suas aulas");
  });
});

describe("lixeira de curso e exports vazios", () => {
  it("lixeira explica acesso, aulas guardadas e confirma impacto", () => {
    for (const file of ["components/professor-courses-list.tsx", "components/professor-courses-trash-manager.tsx"]) {
      const source = read(file);
      expect(source).toContain("COURSE_TRASH_CONFIRM_IMPACT");
      expect(source).toContain("perde o acesso enquanto ele estiver na lixeira");
      expect(source).toContain("Módulos, aulas e registros ficam guardados");
    }
  });

  it("exports ficam desabilitados quando não há o que exportar", () => {
    const checks: Array<[string, string]> = [
      ["app/admin/chamada/page.tsx", "disabled={visibleRecords.length === 0}"],
      ["app/dashboard/anotacoes/page.tsx", "filtered.length === 0"],
      ["app/dashboard/compras/page.tsx", "disabled={purchases.length === 0}"],
      ["app/dashboard/historico/page.tsx", "disabled={filteredGrades.length === 0}"],
      ["components/teacher-progress-export.tsx", "disabled={students.length === 0}"],
      ["components/profile-billing-section.tsx", "disabled={filteredPurchases.length === 0}"],
      ["app/admin/relatorios-academicos/page.tsx", "disabled={!data?.reports?.length}"],
    ];
    for (const [file, trecho] of checks) {
      expect(read(file), file).toContain(trecho);
    }
  });
});
