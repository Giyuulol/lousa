/**
 * Sons do pomodoro, sintetizados com a Web Audio API (sem arquivos de áudio).
 *
 * Pensados para não assustar: só senoides, ataque lento, decaimento longo, volume baixo,
 * filtro passa-baixa para tirar o brilho, uma reverberação curta e um limitador de pico.
 * O som é agendado no relógio do áudio, que não atrasa quando a janela fica em segundo plano.
 */
import type { SoundKind } from "./logic";

/** "pausa": o foco acabou (melodia descendo, relaxa). "foco": a pausa acabou (melodia subindo). */
export type Cue = "pausa" | "foco";

export const SOUND_LABELS: Record<SoundKind, string> = {
  sino: "Sino suave",
  kalimba: "Kalimba",
  tigela: "Tigela tibetana",
};

interface Partial {
  ratio: number;
  gain: number;
  /** Fração do decaimento da nota. */
  decay: number;
}
interface Voice {
  partials: Partial[];
  attack: number;
  decay: number;
  gap: number;
  notes: Record<Cue, number[]>;
}

// Notas da escala pentatônica de dó: soam bem em qualquer ordem.
const C4 = 261.63, G4 = 392.0, C5 = 523.25, D5 = 587.33, E5 = 659.25, G5 = 783.99, A5 = 880.0;

const VOICES: Record<SoundKind, Voice> = {
  sino: {
    partials: [
      { ratio: 1, gain: 1, decay: 1 },
      { ratio: 2.0, gain: 0.12, decay: 0.45 },
      { ratio: 3.01, gain: 0.04, decay: 0.25 },
    ],
    attack: 0.035,
    decay: 2.8,
    gap: 0.34,
    notes: { pausa: [E5, C5, G4], foco: [G4, C5, E5] },
  },
  kalimba: {
    partials: [
      { ratio: 1, gain: 1, decay: 1 },
      { ratio: 3.0, gain: 0.07, decay: 0.15 },
    ],
    attack: 0.012,
    decay: 1.5,
    gap: 0.2,
    notes: { pausa: [A5, G5, E5, D5, C5], foco: [C5, D5, E5, G5, A5] },
  },
  tigela: {
    partials: [
      { ratio: 1, gain: 1, decay: 1 },
      { ratio: 1.004, gain: 0.55, decay: 1 }, // batimento lento que "canta"
      { ratio: 2.71, gain: 0.22, decay: 0.6 },
      { ratio: 5.2, gain: 0.05, decay: 0.3 },
    ],
    attack: 0.3,
    decay: 6,
    gap: 1.6,
    notes: { pausa: [C4], foco: [C4, G4] },
  },
};

let ctx: AudioContext | null = null;
let bus: AudioNode | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    bus = buildBus(ctx);
  }
  return ctx;
}

/** Cadeia comum: passa-baixa → (seco + reverberação) → limitador → saída. */
function buildBus(c: AudioContext): AudioNode {
  const input = c.createGain();
  const lowpass = c.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 2400;
  lowpass.Q.value = 0.4;
  const dry = c.createGain();
  dry.gain.value = 0.8;
  const wet = c.createGain();
  wet.gain.value = 0.3;
  const reverb = c.createConvolver();
  reverb.buffer = impulse(c, 2.5);
  const limiter = c.createDynamicsCompressor();
  limiter.threshold.value = -20;
  limiter.knee.value = 12;
  limiter.ratio.value = 4;
  input.connect(lowpass);
  lowpass.connect(dry);
  lowpass.connect(reverb);
  reverb.connect(wet);
  dry.connect(limiter);
  wet.connect(limiter);
  limiter.connect(c.destination);
  return input;
}

/** Resposta de sala sintética: ruído que se apaga devagar. */
function impulse(c: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  return buf;
}

/** Chame dentro de um clique: o sistema só libera áudio depois de um gesto do usuário. */
export function unlockAudio(): void {
  const c = getCtx();
  if (c && c.state === "suspended") void c.resume();
}

export interface ScheduledSound {
  /** Momento (relógio do áudio, em segundos) em que o som começa. */
  at: number;
  cancel(): void;
}

/** Agenda o aviso para daqui a `delaySec` segundos. */
export function scheduleCue(kind: SoundKind, cue: Cue, volume: number, delaySec: number): ScheduledSound | null {
  const c = getCtx();
  if (!c || !bus) return null;
  const voice = VOICES[kind];
  const out = c.createGain();
  out.connect(bus);
  const start = c.currentTime + Math.max(0, delaySec) + 0.03;
  const oscs: OscillatorNode[] = [];
  const level = Math.min(1, Math.max(0, volume)) * 0.2;

  voice.notes[cue].forEach((freq, i) => {
    const t0 = start + i * voice.gap;
    for (const p of voice.partials) {
      const osc = c.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq * p.ratio;
      const g = c.createGain();
      const peak = Math.max(0.0002, level * p.gain);
      const end = t0 + voice.attack + voice.decay * p.decay;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + voice.attack);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(g);
      g.connect(out);
      osc.start(t0);
      osc.stop(end + 0.05);
      oscs.push(osc);
    }
  });

  return {
    at: start,
    cancel() {
      for (const o of oscs) {
        try {
          o.stop();
        } catch {
          /* já parou */
        }
      }
      out.disconnect();
    },
  };
}

/** Relógio atual do áudio (segundos), ou `null` sem áudio. */
export function audioNow(): number | null {
  return ctx ? ctx.currentTime : null;
}

/** Toca o som agora, para o usuário ouvir antes de escolher. */
export function previewSound(kind: SoundKind, volume: number): void {
  unlockAudio();
  scheduleCue(kind, "pausa", volume, 0);
}
