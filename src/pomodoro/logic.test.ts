import { describe, expect, it } from "vitest";
import { DEFAULT_POMODORO, formatClock, nextPhase, phaseMs } from "./logic";

describe("nextPhase", () => {
  it("depois do foco vem pausa curta, e a cada N focos uma pausa longa", () => {
    expect(nextPhase("foco", 1, 4)).toBe("pausa");
    expect(nextPhase("foco", 3, 4)).toBe("pausa");
    expect(nextPhase("foco", 4, 4)).toBe("pausaLonga");
    expect(nextPhase("foco", 8, 4)).toBe("pausaLonga");
  });
  it("depois de qualquer pausa volta o foco", () => {
    expect(nextPhase("pausa", 1, 4)).toBe("foco");
    expect(nextPhase("pausaLonga", 4, 4)).toBe("foco");
  });
});

describe("phaseMs", () => {
  it("usa os minutos de cada etapa", () => {
    expect(phaseMs("foco", DEFAULT_POMODORO)).toBe(25 * 60_000);
    expect(phaseMs("pausa", DEFAULT_POMODORO)).toBe(5 * 60_000);
    expect(phaseMs("pausaLonga", DEFAULT_POMODORO)).toBe(15 * 60_000);
  });
});

describe("formatClock", () => {
  it("mostra minutos e segundos, arredondando para cima", () => {
    expect(formatClock(25 * 60_000)).toBe("25:00");
    expect(formatClock(61_001)).toBe("1:02");
    expect(formatClock(999)).toBe("0:01");
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(-500)).toBe("0:00");
  });
  it("mostra horas quando passa de 60 minutos", () => {
    expect(formatClock(90 * 60_000)).toBe("1:30:00");
  });
});
