import { useEffect, useState } from "react";
import { useApp } from "./store";

const query = () => matchMedia("(prefers-color-scheme: dark)");

/** `true` quando o tema efetivo é o escuro (escolha do usuário ou do macOS, no modo Automático). */
export function useIsDark(): boolean {
  const theme = useApp((s) => s.settings.theme);
  const [systemDark, setSystemDark] = useState(() => query().matches);
  useEffect(() => {
    const mq = query();
    const on = () => setSystemDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return theme === "dark" || (theme === "system" && systemDark);
}

/** Alterna entre claro e escuro a partir do que está na tela agora. */
export function toggleTheme(currentlyDark: boolean): void {
  useApp.getState().updateSettings({ theme: currentlyDark ? "light" : "dark" });
}
