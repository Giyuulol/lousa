import * as Popover from "@radix-ui/react-popover";
import { Pause, Play, RotateCcw, SkipForward, Timer, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { kbd } from "../lib/platform";
import { formatClock, PHASE_LABELS, phaseMs, type Phase, type SoundKind } from "./logic";
import { previewSound, SOUND_LABELS } from "./sounds";
import { remainingOf, usePomodoro } from "./store";

const PHASES: Phase[] = ["foco", "pausa", "pausaLonga"];

/** Tempo restante, atualizado na tela enquanto o cronômetro roda. */
function useRemaining(): number {
  const running = usePomodoro((s) => s.running);
  const endsAt = usePomodoro((s) => s.endsAt);
  const remainingMs = usePomodoro((s) => s.remainingMs);
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => redraw((n) => n + 1), 250);
    return () => window.clearInterval(id);
  }, [running]);
  return remainingOf({ running, endsAt, remainingMs });
}

/** Cronômetro na barra do topo: fica visível em qualquer página. */
export function PomodoroButton() {
  const phase = usePomodoro((s) => s.phase);
  const running = usePomodoro((s) => s.running);
  const settings = usePomodoro((s) => s.settings);
  const remaining = useRemaining();
  const total = phaseMs(phase, settings);
  const started = running || remaining < total;
  const progress = total > 0 ? Math.min(1, Math.max(0, 1 - remaining / total)) : 0;

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`pomo-pill is-${phase}` + (running ? " is-running" : "") + (started ? "" : " is-idle")}
          style={{ ["--pomo-progress" as string]: `${progress * 100}%` }}
          title={`Cronômetro pomodoro (${kbd("⌘⇧P")} começa ou pausa)`}
          aria-label={`Pomodoro: ${PHASE_LABELS[phase]}, ${formatClock(remaining)}${running ? "" : ", parado"}`}
        >
          {running ? <span className="pomo-dot-live" aria-hidden /> : <Timer size={15} />}
          <span className="pomo-time">{formatClock(remaining)}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover pomo-panel" align="end" sideOffset={6} collisionPadding={12}>
          <PomodoroPanel remaining={remaining} total={total} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function PomodoroPanel({ remaining, total }: { remaining: number; total: number }) {
  const phase = usePomodoro((s) => s.phase);
  const running = usePomodoro((s) => s.running);
  const completedFocus = usePomodoro((s) => s.completedFocus);
  const settings = usePomodoro((s) => s.settings);
  const { toggle, reset, skip, setPhase, updateSettings } = usePomodoro.getState();

  const paused = !running && remaining < total;
  const progress = total > 0 ? Math.min(1, Math.max(0, 1 - remaining / total)) : 0;
  const R = 52;
  const C = 2 * Math.PI * R;
  const inCycle = completedFocus % settings.longEvery;
  const untilLong = settings.longEvery - inCycle;

  return (
    <div className={`pomo is-${phase}`}>
      <div className="segmented pomo-phases" role="tablist" aria-label="Etapa">
        {PHASES.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={phase === p} className={phase === p ? "is-on" : ""} onClick={() => setPhase(p)}>
            {PHASE_LABELS[p]}
          </button>
        ))}
      </div>

      <div className="pomo-dial">
        <svg viewBox="0 0 120 120" aria-hidden>
          <circle className="pomo-track" cx="60" cy="60" r={R} />
          <circle className="pomo-arc" cx="60" cy="60" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 60 60)" />
        </svg>
        <div className="pomo-dial-text" aria-live="off">
          <strong>{formatClock(remaining)}</strong>
          <span>{paused ? "Pausado" : running ? (phase === "foco" ? "Focando" : "Descansando") : PHASE_LABELS[phase]}</span>
        </div>
      </div>

      <div className="pomo-controls">
        <button type="button" className="icon-btn" onClick={reset} title="Recomeçar esta etapa" aria-label="Recomeçar esta etapa">
          <RotateCcw size={17} />
        </button>
        <button type="button" className="btn primary pomo-main" onClick={toggle}>
          {running ? (<><Pause size={16} /> Pausar</>) : (<><Play size={16} /> {paused ? "Continuar" : "Começar"}</>)}
        </button>
        <button type="button" className="icon-btn" onClick={skip} title="Pular para a próxima etapa" aria-label="Pular para a próxima etapa">
          <SkipForward size={17} />
        </button>
      </div>

      <div className="pomo-cycle">
        <span className="pomo-dots" aria-hidden>
          {Array.from({ length: settings.longEvery }, (_, i) => (
            <span key={i} className={"pomo-dot" + (i < inCycle ? " is-done" : "")} />
          ))}
        </span>
        <span>
          {completedFocus === 0
            ? `Pausa longa a cada ${settings.longEvery} focos`
            : `${completedFocus} ${completedFocus === 1 ? "foco concluído" : "focos concluídos"} · pausa longa em ${untilLong}`}
        </span>
      </div>

      <details className="pomo-settings">
        <summary>Ajustes</summary>
        <div className="pomo-grid">
          <MinutesField label="Foco" value={settings.focusMin} onCommit={(v) => updateSettings({ focusMin: v })} />
          <MinutesField label="Pausa curta" value={settings.shortMin} onCommit={(v) => updateSettings({ shortMin: v })} />
          <MinutesField label="Pausa longa" value={settings.longMin} onCommit={(v) => updateSettings({ longMin: v })} />
          <MinutesField label="Pausa longa a cada" unit="focos" value={settings.longEvery} onCommit={(v) => updateSettings({ longEvery: v })} />
        </div>
        <div className="pomo-row">
          <label htmlFor="pomo-sound">Som</label>
          <select id="pomo-sound" value={settings.sound} onChange={(e) => updateSettings({ sound: e.target.value as SoundKind })}>
            {(Object.keys(SOUND_LABELS) as SoundKind[]).map((k) => (
              <option key={k} value={k}>{SOUND_LABELS[k]}</option>
            ))}
          </select>
          <button type="button" className="btn ghost small" onClick={() => previewSound(settings.sound, settings.volume)}>
            <Volume2 size={14} /> Ouvir
          </button>
        </div>
        <div className="pomo-row">
          <label htmlFor="pomo-volume">Volume</label>
          <input
            id="pomo-volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.volume}
            onChange={(e) => updateSettings({ volume: Number(e.target.value) })}
            onPointerUp={() => previewSound(settings.sound, usePomodoro.getState().settings.volume)}
            aria-valuetext={settings.volume === 0 ? "sem som" : `${Math.round(settings.volume * 100)}%`}
          />
          <span className="pomo-vol">{settings.volume === 0 ? "sem som" : `${Math.round(settings.volume * 100)}%`}</span>
        </div>
        <label className="pomo-check">
          <input type="checkbox" checked={settings.autoStart} onChange={(e) => updateSettings({ autoStart: e.target.checked })} />
          Começar a próxima etapa sozinho
        </label>
      </details>
    </div>
  );
}

/** Campo de minutos: só grava ao sair do campo ou apertar Enter (dá para apagar e redigitar). */
function MinutesField({ label, value, unit = "min", onCommit }: { label: string; value: number; unit?: string; onCommit(v: number): void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Number(text);
    if (text.trim() === "" || !Number.isFinite(n)) setText(String(value));
    else onCommit(n);
  };
  return (
    <label className="pomo-num">
      <span>{label}</span>
      <span className="pomo-num-input">
        <input
          type="number"
          inputMode="numeric"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
        />
        {unit}
      </span>
    </label>
  );
}

