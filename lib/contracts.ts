export const CONTRACT_VERSION = "v1.1 — 26/12/2026";
export const CONTRACT_LEGAL_NOTICE =
  "Modelo operacional em linguagem clara. Não substitui a revisão jurídica de um advogado antes do uso definitivo. Em caso de divergência, valem as condições confirmadas na contratação e a legislação aplicável (CDC e LGPD).";

export type ContractTemplate = {
  key: string;
  title: string;
  summary: string;
  priceReference: string;
  clauses: string[];
};

const commonClauses = [
  "Remarcação: avise com pelo menos 24 horas de antecedência. Falta sem aviso pode ser considerada aula dada, salvo motivo justo comprovado e acordo em contrário.",
  "Cancelamento e reembolso: você pode cancelar a qualquer momento. Aulas já dadas e materiais já entregues não são reembolsados; o saldo de aulas pagas e não dadas é devolvido de forma proporcional, pelo mesmo meio de pagamento sempre que possível. Em compra feita pela internet, vale o direito de arrependimento em até 7 dias corridos do recebimento/aceite, nos termos do CDC.",
  "Atraso de pagamento: após o vencimento e o período de carência combinado, as aulas podem ficar pausadas até a regularização, sem multa abusiva. Nenhuma cobrança é feita sem aviso prévio.",
  "Material e plataforma: o material digital e o acesso à plataforma estão incluídos durante a contratação. O material é para uso pessoal do aluno e não pode ser revendido ou redistribuído.",
  "Privacidade (LGPD): seus dados são usados só para matrícula, aulas, pagamento, comunicação e obrigações legais. Você pode pedir acesso, correção e exclusão dos seus dados pelos canais oficiais, observadas as retenções legais.",
  "Gravação, imagem e voz: aula só é gravada e imagem/voz só são usadas com consentimento específico e separado. Sem esse consentimento, nada é gravado nem publicado.",
  "Resultado: o aprendizado depende também de frequência e prática. Não há promessa de aprovação em exame, nota ou fluência em prazo determinado.",
  "Comunicação oficial: WhatsApp e e-mail oficiais informados no site. Guarde comprovantes de pagamento e as confirmações de formato, dias, horários e valor.",
];

export const CONTRACT_TEMPLATES: ContractTemplate[] = [
  {
    key: "individual-online",
    title: "Aulas individuais online — avulsa e pacotes",
    summary: "Aula individual por videochamada, avulsa ou em pacote, com material digital incluído.",
    priceReference: "R$ 75/hora · pacote de 4 aulas R$ 280 · pacote de 8 aulas R$ 520",
    clauses: [
      "Formato: aula individual online de 1 hora, em dias e horários combinados. Nos cursos próprios não há atendimento às terças e sábados.",
      "Pagamento: pacotes são pagos antes de começar, por Pix ou cartão. O valor final é o confirmado na contratação, já com qualquer condição especial registrada na sua cópia.",
      ...commonClauses,
    ],
  },
  {
    key: "presencial",
    title: "Aulas presenciais na residência do aluno",
    summary: "Aula individual presencial em Salvador, na residência do aluno, com condições combinadas antes.",
    priceReference: "R$ 100/hora · pacote de 4 aulas R$ 370 · pacote de 8 aulas R$ 700",
    clauses: [
      "Formato: aula individual presencial de 1 hora na residência do aluno em Salvador. Bairro, endereço e viabilidade são confirmados antes de qualquer pagamento; para deslocamento maior pode valer o mínimo de 2 aulas seguidas, combinado antes.",
      "Pagamento: pacotes são pagos antes de começar, por Pix ou cartão. O valor final é o confirmado na contratação, já com qualquer condição especial registrada na sua cópia.",
      ...commonClauses,
    ],
  },
  {
    key: "turma-online",
    title: "Turma online mensal",
    summary: "Turma online de 4 a 6 alunos, 2 aulas por semana de 1 hora, mensalidade por aluno.",
    priceReference: "R$ 450 por aluno/mês · turma fundadora R$ 400/aluno/mês enquanto matriculado · cerca de 8h/mês = R$ 56,25/hora · material digital incluído",
    clauses: [
      "Formato: turma online de 4 a 6 alunos, 2 aulas por semana de 1 hora (cerca de 8 horas por mês). A mensalidade é por aluno e já considera o calendário do mês.",
      "Pagamento: mensalidade com vencimento no dia 10 e 5 dias de carência, por Pix ou cartão. Após a carência, as aulas ficam pausadas até a regularização.",
      "Faltas na turma: a aula da turma acontece no horário marcado; falta individual não gera aula de reposição automática, salvo acordo expresso.",
      ...commonClauses,
    ],
  },
  {
    key: "experimental",
    title: "Aula experimental gratuita",
    summary: "Aula experimental online e gratuita, de cerca de 30 minutos, sem obrigação de matrícula.",
    priceReference: "Gratuita · cerca de 30 minutos · online",
    clauses: [
      "A aula experimental é gratuita, online, de cerca de 30 minutos e não gera obrigação de matrícula para nenhuma das partes.",
      "O teste de nível do site é uma autoavaliação gratuita e não vale como certificado.",
      ...commonClauses.slice(4),
    ],
  },
  {
    key: "materiais",
    title: "Materiais e workbooks — digitais e impressos",
    summary: "Compra de materiais/workbooks digitais ou impressos, com licença de uso pessoal.",
    priceReference: "Workbooks R$ 19,90 / R$ 24,90 / R$ 29,90 · impresso avulso +R$ 5/aula quando contratado",
    clauses: [
      "O material digital é liberado após a confirmação do pagamento. Material impresso, quando contratado, tem valor e entrega combinados antes.",
      "Licença: o material é para estudo pessoal do comprador. É proibido revender, compartilhar publicamente ou redistribuir os arquivos.",
      ...commonClauses.slice(1, 3),
      ...commonClauses.slice(4),
    ],
  },
  {
    key: "condicao-especial",
    title: "Aditivo de condição especial / cupom",
    summary: "Desconto na primeira compra, recorrente por meses, enquanto matriculado ou acesso social — inclusive acumulado em fases.",
    priceReference: "Percentual, período e valor final registrados na cópia individual do aluno, sem expor código",
    clauses: [
      "A condição especial vale só para o aluno e o formato registrados na cópia individual, pelo período nela descrito: primeira compra/mensalidade, meses definidos, enquanto matriculado ou acesso social com revisão.",
      "Acúmulo em fases é permitido quando registrado: por exemplo, 40% na primeira mensalidade e 20% nas demais. Percentuais na mesma cobrança se multiplicam, não se somam: 40% + 20% na mesma fatura equivalem a 52% de desconto efetivo.",
      "Quando a condição termina, volta o preço cheio vigente, com aviso prévio. O código do cupom nunca é escrito no contrato nem na cópia do aluno; registra-se apenas a condição concedida.",
      "Condição de acesso social/bolsa é pessoal, intransferível e pode ser revista se as condições que a justificaram mudarem, sempre com aviso e sem cobrança retroativa.",
      ...commonClauses.slice(4),
    ],
  },
  {
    key: "menor-responsavel",
    title: "Menor de idade / responsável — autorização e consentimentos",
    summary: "Autorização do responsável legal, dados do menor (LGPD) e consentimentos opcionais separados.",
    priceReference: "Anexo ao contrato do formato contratado",
    clauses: [
      "Quem contrata e paga por aluno menor de 18 anos é o pai, a mãe ou o responsável legal, que autoriza a participação do menor nas aulas.",
      "Dados do menor são tratados no melhor interesse dele, com consentimento específico do responsável, apenas para matrícula, aulas e comunicação com o responsável (LGPD, art. 14).",
      "Imagem, voz e gravação do menor só com autorização opcional, separada e expressa do responsável. Sem essa autorização, nada é gravado nem publicado.",
      ...commonClauses.slice(4),
    ],
  },
  {
    key: "resumo-aceite",
    title: "Resumo em linguagem simples — aceite",
    summary: "Resumo de uma página do que você está contratando, para conferir antes de confirmar.",
    priceReference: "Confira formato, valor final, desconto e vencimento na sua cópia individual",
    clauses: [
      "Confira antes de confirmar: formato contratado, dias e horários, valor final já com desconto, forma de pagamento e vencimento.",
      "Você recebe a sua cópia individual do contrato na área do aluno, em PDF, para guardar.",
      ...commonClauses.slice(0, 3),
    ],
  },
];

export function getContractTemplate(key: string): ContractTemplate | null {
  return CONTRACT_TEMPLATES.find((template) => template.key === key) ?? null;
}

/**
 * Quem pode ver/baixar uma cópia individual. Aluno só a própria;
 * admin/superadmin têm escopo global; professor SÓ nos contratos de
 * cursos que gerencia por vínculo explícito (dono/atribuído de oferta —
 * `managedCourseIds`, mesmo critério de `canManageCourse`). Papel de
 * professor sozinho não libera contrato de aluno alheio (auditoria de
 * segurança de 26/12/2026). Fora de escopo, a rota responde 404.
 */
export function canAccessContractCopy(input: {
  viewerId: number;
  viewerRole: string | null | undefined;
  ownerId: number;
  previewStudent?: boolean;
  courseId?: number | null;
  managedCourseIds?: readonly number[] | null;
}): boolean {
  if (input.viewerId === input.ownerId) return true;
  if (input.previewStudent) return false;
  if (input.viewerRole === "admin" || input.viewerRole === "super_admin") return true;
  if (input.viewerRole !== "professor") return false;
  return (
    typeof input.courseId === "number" &&
    Array.isArray(input.managedCourseIds) &&
    input.managedCourseIds.includes(input.courseId)
  );
}

export function isTeacherRole(role: string | null | undefined): boolean {
  return role === "professor" || role === "admin" || role === "super_admin";
}

export function formatBrl(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "—";
  return amount.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
