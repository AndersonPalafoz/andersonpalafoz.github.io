import { describe, expect, it } from "vitest";
import { calculateStreakDays, computeLevelForPoints, getStreakBonus, isApprovedStudentSession } from "./gamification";

function utcDay(day: string) {
  return new Date(`${day}T12:00:00.000Z`);
}

describe("gamification rules", () => {
  it("calcula a sequência em America/Bahia, viva até ontem", () => {
    const today = utcDay("2026-08-19");
    expect(calculateStreakDays([utcDay("2026-08-17"), utcDay("2026-08-18"), today], today)).toBe(3);
    // Ontem mantém viva até o fim de hoje (sem punir quem ainda não estudou hoje).
    expect(calculateStreakDays([utcDay("2026-08-18")], today)).toBe(1);
    expect(calculateStreakDays([utcDay("2026-08-17")], today)).toBe(0);
  });

  it("estudar 23h30 em Salvador conta naquele dia, não no dia UTC seguinte", () => {
    // 2026-08-19T02:30Z = 2026-08-18 23:30 em America/Bahia.
    const night = new Date("2026-08-19T02:30:00.000Z");
    const todayBahia = new Date("2026-08-19T15:00:00.000Z"); // 12h em Salvador, 19/08
    expect(calculateStreakDays([night], todayBahia)).toBe(1);
    // 7 noites seguidas às 23h30 locais = sequência de 7.
    const nights = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 7, 13 + i, 2, 30)));
    expect(calculateStreakDays(nights, new Date("2026-08-19T15:00:00.000Z"))).toBe(7);
  });

  it("keeps streak bonuses explicit and deterministic", () => {
    expect(getStreakBonus(7)).toBe(50);
    expect(getStreakBonus(14)).toBe(100);
    expect(getStreakBonus(8)).toBe(0);
  });

  it("accepts only approved sessions, with admin as an explicit exception", () => {
    expect(isApprovedStudentSession(null)).toBe(false);
    expect(isApprovedStudentSession({ user: { role: "user", approvalStatus: "pending" } })).toBe(false);
    expect(isApprovedStudentSession({ user: { role: "user", approvalStatus: "approved" } })).toBe(true);
    expect(isApprovedStudentSession({ user: { role: "admin", approvalStatus: "pending" } })).toBe(true);
  });

  it("faixas por pontos sem prometer CEFR", () => {
    expect(computeLevelForPoints(0)).toBe("Explorador");
    expect(computeLevelForPoints(99)).toBe("Explorador");
    expect(computeLevelForPoints(100)).toBe("Iniciante");
    expect(computeLevelForPoints(300)).toBe("Intermediário");
    expect(computeLevelForPoints(700)).toBe("Intermediário Alto");
    expect(computeLevelForPoints(1500)).toBe("Avançado");
    expect(computeLevelForPoints(3000)).toBe("Mestre");
    expect(computeLevelForPoints(999999)).toBe("Mestre");
  });
});
