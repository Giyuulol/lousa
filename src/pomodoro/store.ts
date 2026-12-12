import { toast } from "sonner";
import { create } from "zustand";
import { clampInt, DEFAULT_POMODORO, nextPhase, PHASE_LABELS, phaseMs, type Phase, type PomodoroSettings } from "./logic";
import { audioNow, scheduleCue, unlockAudio, type ScheduledSound } from "./sounds";

const SETTINGS_KEY = "lousa.pomodoro";

function loadSettings(): PomodoroSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_POMODORO, ...JSON.parse(raw) } : DEFAULT_POMODORO;
  } catch {
    return DEFAULT_POMODORO;
  }
}

interface PomodoroState {
  phase: Phase;
  running: boolean;
  /** Horário (Date.now) em que a etapa termina, enquanto está rodando. */
  endsAt: number | null;
  /** Tempo restante quando pausado. */
  remainingMs: number;
  /** Focos concluídos nesta sessão do app. */
  completedFocus: number;
  settings: PomodoroSettings;

  start(): void;
  pause(): void;
  toggle(): void;
  reset(): void;
  skip(): void;
  setPhase(phase: Phase): void;
  updateSettings(patch: Partial<PomodoroSettings>): void;
  /** Chamado pelo relógio da interface; conclui a etapa quando o tempo acaba. */
  tick(now: number): void;
}

/** Som já agendado para o fim da etapa atual. */
let pending: ScheduledSound | null = null;
function cancelPending() {
  pending?.cancel();
  pending = null;
}

export function remainingOf(s: Pick<PomodoroState, "running" | "endsAt" | "remainingMs">, now = Date.now()): number {
  return s.running && s.endsAt ? Math.max(0, s.endsAt - now) : s.remainingMs;
}

export const usePomodoro = create<PomodoroState>((set, get) => {
  const initial = loadSettings();

  /** Conclui a etapa atual e prepara (ou começa) a próxima. */
  const complete = (silent: boolean) => {
    const { phase, completedFocus, settings } = get();
    if (silent) {
      cancelPending();
    } else {
      // Se o relógio do áudio ficou parado (janela suspensa), o som agendado não tocou: toca agora.
      const now = audioNow();
      if (pending && now !== null && pending.at > now + 0.5) {
        cancelPending();
        scheduleCue(settings.sound, phase === "foco" ? "pausa" : "foco", settings.volume, 0);
      }
      pending = null;
    }
    const done = phase === "foco" ? completedFocus + 1 : completedFocus;
    const next = nextPhase(phase, done, settings.longEvery);
    set({ phase: next, completedFocus: done, running: false, endsAt: null, remainingMs: phaseMs(next, settings) });
    if (settings.autoStart) get().start();
    if (!silent) {
      const msg =
        phase === "foco"
          ? `Foco concluído. Hora de uma ${next === "pausaLonga" ? "pausa longa" : "pausa"} de ${phaseMs(next, settings) / 60_000} min.`
          : "Pausa concluída. Pronto para focar de novo?";
      toast(msg, settings.autoStart ? { duration: 6000 } : { duration: 12000, action: { label: `Começar ${PHASE_LABELS[next].toLowerCase()}`, onClick: () => get().start() } });
    }
  };

  return {
    phase: "foco",
    running: false,
    endsAt: null,
    remainingMs: phaseMs("foco", initial),
    completedFocus: 0,
    settings: initial,

    start() {
      const s = get();
      if (s.running) return;
      unlockAudio();
      const remaining = s.remainingMs > 0 ? s.remainingMs : phaseMs(s.phase, s.settings);
      cancelPending();
      pending = scheduleCue(s.settings.sound, s.phase === "foco" ? "pausa" : "foco", s.settings.volume, remaining / 1000);
      set({ running: true, endsAt: Date.now() + remaining, remainingMs: remaining });
    },
    pause() {
      const s = get();
      if (!s.running) return;
      cancelPending();
      set({ running: false, endsAt: null, remainingMs: remainingOf(s) });
    },
    toggle() {
      if (get().running) get().pause();
      else get().start();
    },
    reset() {
      cancelPending();
      const { phase, settings } = get();
      set({ running: false, endsAt: null, remainingMs: phaseMs(phase, settings) });
    },
    skip() {
      complete(true);
    },
    setPhase(phase) {
      cancelPending();
      set({ phase, running: false, endsAt: null, remainingMs: phaseMs(phase, get().settings) });
    },
    updateSettings(patch) {
      const prev = get().settings;
      const settings: PomodoroSettings = { ...prev, ...patch };
      settings.focusMin = clampInt(settings.focusMin, 1, 180);
      settings.shortMin = clampInt(settings.shortMin, 1, 60);
      settings.longMin = clampInt(settings.longMin, 1, 90);
      settings.longEvery = clampInt(settings.longEvery, 2, 12);
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      } catch {
        /* sem armazenamento: vale só nesta sessão */
      }
      const s = get();
      const untouched = !s.running && s.remainingMs === phaseMs(s.phase, prev);
      set({ settings, ...(untouched ? { remainingMs: phaseMs(s.phase, settings) } : {}) });
      // Som ou volume mudaram com o cronômetro rodando: reagenda o aviso.
      if (s.running && (patch.sound !== undefined || patch.volume !== undefined)) {
        cancelPending();
        pending = scheduleCue(settings.sound, s.phase === "foco" ? "pausa" : "foco", settings.volume, remainingOf(s) / 1000);
      }
    },
    tick(now) {
      const s = get();
      if (s.running && s.endsAt !== null && now >= s.endsAt) complete(false);
    },
  };
});
