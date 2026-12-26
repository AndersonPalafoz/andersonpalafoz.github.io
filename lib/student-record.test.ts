import { describe, expect, it } from "vitest";
import {
  applyStudentRecordFilters,
  attendanceEntryFromMap,
  gradesAverage,
  IdentityUnion,
  parseCsv,
  parseStudentRecordKey,
  paymentSummary,
  studentRecordKey,
  summarizeAttendance,
  toCsv,
  validateImportRows,
  whatsappUrlForPhone,
} from "@/lib/student-record";

// Fixtures fictícias — nenhum dado real de aluno.
describe("ficha única: identidade", () => {
  it("prioriza conta, depois externo, depois matrícula da oferta", () => {
    expect(studentRecordKey({ userId: 7, externalStudentId: 9 })).toBe("user-7");
    expect(studentRecordKey({ externalStudentId: 9, courseOfferStudentId: 3 })).toBe("external-9");
    expect(studentRecordKey({ courseOfferStudentId: 3 })).toBe("offer-student-3");
    expect(parseStudentRecordKey("user-7")).toEqual({ kind: "user", id: 7 });
    expect(parseStudentRecordKey("user-0")).toBeNull();
    expect(parseStudentRecordKey("../etc")).toBeNull();
  });

  it("une registros do mesmo aluno em vários contextos", () => {
    const union = new IdentityUnion();
    union.union("user-7", "offer-student-3");
    union.union("user-7", "external-9");
    union.union("external-10", "offer-student-4");
    expect(union.groupOf("offer-student-3")).toBe(union.groupOf("external-9"));
    expect(union.groupOf("external-10")).not.toBe(union.groupOf("user-7"));
  });
});

describe("ficha única: presença e notas sem inventar", () => {
  it("resume presença e lê mapa de chamada", () => {
    const summary = summarizeAttendance([
      { date: "2026-12-01", status: "present" },
      { date: "2026-12-08", status: "absent" },
      { date: "2026-12-15", status: "late" },
    ]);
    expect(summary.percent).toBe(66.7);
    expect(summarizeAttendance([]).percent).toBeNull();
    expect(attendanceEntryFromMap('{"42":"presente"}', "2026-12-01", [42])?.status).toBe("present");
    expect(attendanceEntryFromMap("não-json", "2026-12-01", [42])).toBeNull();
  });

  it("média só com nota real", () => {
    expect(gradesAverage([])).toBeNull();
    expect(gradesAverage([{ score: "8", maxScore: "10" }, { score: "9", maxScore: "10" }])).toBe(8.5);
  });
});

describe("ficha única: pagamento por tipo de curso", () => {
  const afterGrace = new Date(2026, 11, 21);

  it("turma online: dia 10 + 5 de carência, atraso só sem registro confirmado", () => {
    const overdue = paymentSummary({ contextId: "turma-online", enrollmentStatus: "active", fulfilledAt: [], presenceCount: 0, today: afterGrace });
    expect(overdue.overdue).toBe(true);
    expect(overdue.priceLabel).toBe("R$ 450/aluno/mês");
    const paid = paymentSummary({ contextId: "turma-online", enrollmentStatus: "active", fulfilledAt: [new Date(2026, 11, 9)], presenceCount: 0, today: afterGrace });
    expect(paid.overdue).toBe(false);
    const withinGrace = paymentSummary({ contextId: "turma-online", enrollmentStatus: "active", fulfilledAt: [], presenceCount: 0, today: new Date(2026, 11, 14) });
    expect(withinGrace.overdue).toBe(false);
  });

  it("Pix manual registrado confirma o mês e não acusa atraso", () => {
    const pix = paymentSummary({
      contextId: "turma-online",
      enrollmentStatus: "active",
      fulfilledAt: [],
      manualPayments: [{ paidAt: new Date(2026, 11, 10, 12), amount: "450.00", method: "pix" }],
      presenceCount: 0,
      today: afterGrace,
    });
    expect(pix.overdue).toBe(false);
    expect(pix.statusLabel).toContain("confirmado");
    expect(pix.detail).toContain("Pix manual registrado");
    expect(pix.detail).toContain("450");
    const lastMonth = paymentSummary({
      contextId: "turma-online",
      enrollmentStatus: "active",
      fulfilledAt: [],
      manualPayments: [{ paidAt: new Date(2026, 10, 10, 12), amount: "450.00" }],
      presenceCount: 0,
      today: afterGrace,
    });
    expect(lastMonth.overdue).toBe(true);
  });

  it("pacote 4/8 com saldo pelas presenças, sem inventar tamanho", () => {
    const pack = paymentSummary({ contextId: "pacote-online", fulfilledAt: [], presenceCount: 3, offerName: "Pacote 8 aulas online" });
    expect(pack.packageTotal).toBe(8);
    expect(pack.packageRemaining).toBe(5);
    expect(pack.priceLabel).toContain("R$ 280");
    const unknown = paymentSummary({ contextId: "pacote-presencial", fulfilledAt: [], presenceCount: 2, offerName: "Pacote presencial" });
    expect(unknown.packageRemaining).toBeNull();
  });

  it("experimental gratuita e institucional sem cobrança pelo site", () => {
    expect(paymentSummary({ contextId: "experimental", fulfilledAt: [], presenceCount: 0 }).statusLabel).toBe("Gratuita");
    expect(paymentSummary({ contextId: "profici-isf", fulfilledAt: [], presenceCount: 0 }).detail).toContain("Histórico");
    expect(paymentSummary({ contextId: "individual-online", fulfilledAt: [], presenceCount: 0 }).priceLabel).toBe("R$ 75/h");
    expect(paymentSummary({ contextId: "presencial-residencia", fulfilledAt: [], presenceCount: 0 }).priceLabel).toBe("R$ 100/h");
  });
});

describe("ficha única: filtros", () => {
  const records = [
    { key: "user-1", name: "Aluna Fixture Um", email: "um@exemplo.test", studentIdNumber: null, status: "active", contextIds: ["turma-online" as const], turmaKeys: ["offer-1"], paymentOverdue: true, certificatePending: false, lastActivityAt: "2026-12-20T00:00:00.000Z" },
    { key: "user-2", name: "Aluno Fixture Dois", email: "dois@exemplo.test", studentIdNumber: "2026002", status: "completed", contextIds: ["megaworks" as const], turmaKeys: ["class-2"], paymentOverdue: false, certificatePending: true, lastActivityAt: null },
  ];

  it("filtra nome, turma, tipo, status, atraso, certificado e inatividade", () => {
    expect(applyStudentRecordFilters(records, { query: "fixture um" })).toHaveLength(1);
    expect(applyStudentRecordFilters(records, { turmaKey: "class-2" })[0].key).toBe("user-2");
    expect(applyStudentRecordFilters(records, { contextId: "turma-online" })).toHaveLength(1);
    expect(applyStudentRecordFilters(records, { status: "completed" })).toHaveLength(1);
    expect(applyStudentRecordFilters(records, { paymentOverdue: true })).toHaveLength(1);
    expect(applyStudentRecordFilters(records, { certificatePending: true })).toHaveLength(1);
    expect(applyStudentRecordFilters(records, { inactive: "never" })).toHaveLength(1);
    expect(applyStudentRecordFilters(records, { inactive: "30", today: new Date(2027, 0, 25) })).toHaveLength(2);
  });
});

describe("ficha única: CSV e importação com preview", () => {
  it("exporta e lê CSV com aspas e ponto e vírgula", () => {
    const csv = toCsv(["nome", "email"], [["Aluna; Fixture", "a@exemplo.test"]]);
    expect(parseCsv(csv)).toEqual([{ nome: "Aluna; Fixture", email: "a@exemplo.test" }]);
    expect(parseCsv("nome,email\nAluno Fixture,b@exemplo.test")).toHaveLength(1);
  });

  it("valida alunos, presença e notas antes de gravar", () => {
    const students = validateImportRows("alunos", [
      { nome: "Aluna Fixture", email: "aluna@exemplo.test" },
      { nome: "Sem Email Válido", email: "não-é-email" },
      { nome: "Aluna Fixture", email: "aluna@exemplo.test" },
    ]);
    expect(students.valid).toHaveLength(1);
    expect(students.errors).toHaveLength(2);

    const attendance = validateImportRows("presenca", [
      { nome: "Aluna Fixture", data: "01/12/2026", presenca: "presente" },
      { nome: "Aluna Fixture", data: "2026-13-40", presenca: "presente" },
    ]);
    expect(attendance.valid[0]).toMatchObject({ date: "2026-12-01", attendanceStatus: "present" });
    expect(attendance.errors).toHaveLength(1);

    const grades = validateImportRows("notas", [
      { nome: "Aluna Fixture", avaliacao: "Prova Fixture", nota: "8,5" },
      { nome: "Aluna Fixture", avaliacao: "Prova Fixture 2", nota: "11" },
    ]);
    expect(grades.valid[0].score).toBe("8.5");
    expect(grades.errors).toHaveLength(1);
  });

  it("WhatsApp só com telefone plausível", () => {
    expect(whatsappUrlForPhone("(71) 90000-0000")).toBe("https://wa.me/5571900000000");
    expect(whatsappUrlForPhone("123")).toBeNull();
  });
});
