/** Diferenças de plataforma: o app roda no macOS e no Windows. */

export const isMac: boolean =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

/** Converte um atalho escrito na notação do Mac (⌘ ⇧ ⌥ ↩) para a do Windows/Linux. */
export function formatShortcut(mac: string, onMac: boolean): string {
  if (onMac) return mac;
  return mac.replace(/⌘/g, "Ctrl+").replace(/⇧/g, "Shift+").replace(/⌥/g, "Alt+").replace(/↩/g, "Enter");
}

/** Atalho na notação do sistema em que o app está rodando. */
export const kbd = (mac: string): string => formatShortcut(mac, isMac);

/** Nome do gerenciador de arquivos do sistema. */
export const fileManagerName: string = isMac ? "Finder" : "Explorador de Arquivos";
