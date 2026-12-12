/** Regras do pomodoro, sem estado nem interface (testáveis). */

export type Phase = "foco" | "pausa" | "pausaLonga";
export type SoundKind = "sino" | "kalimba" | "tigela";

export interface PomodoroSettings {
  focusMin: number;
  shortMin: number;
  longMin: number;
  /** Uma pausa longa a cada N focos concluídos. */
  longEvery: number;
  /** Emenda a próxima etapa sem esperar um clique. */
  autoStart: boolean;
  sound: SoundKind;
  /** 0 a 1. */
  volume: number;
}

export const DEFAULT_POMODORO: PomodoroSettings = {
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  longEvery: 4,
  autoStart: false,
  sound: "sino",
  volume: 0.5,
};

export const PHASE_LABELS: Record<Phase, string> = { foco: "Foco", pausa: "Pausa curta", pausaLonga: "Pausa longa" };

export function phaseMs(phase: Phase, s: PomodoroSettings): number {
  const min = phase === "foco" ? s.focusMin : phase === "pausa" ? s.shortMin : s.longMin;
  return min * 60_000;
}

/** Etapa seguinte. `completedFocus` já conta o foco que acabou de terminar. */
export function nextPhase(phase: Phase, completedFocus: number, longEvery: number): Phase {
  if (phase !== "foco") return "foco";
  return completedFocus > 0 && completedFocus % Math.max(1, longEvery) === 0 ? "pausaLonga" : "pausa";
}

/** "25:00", "0:07", "1:30:00". Arredonda para cima: 0,4 s restante ainda mostra 0:01. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Mantém um campo de minutos dentro de limites razoáveis. */
export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}
