import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronRight, CloudOff, Download, FileCode2, FileDown, FileType2, Loader2, Moon, PanelLeft, Sigma, Sun } from "lucide-react";
import { exportCurrent } from "../export/actions";
import { pagePath, useApp } from "../lib/store";
import { toggleTheme, useIsDark } from "../lib/theme";
import { kbd } from "../lib/platform";
import { PomodoroButton } from "../pomodoro/PomodoroButton";

export function Topbar() {
  const pages = useApp((s) => s.pages);
  const currentId = useApp((s) => s.currentId);
  const saveState = useApp((s) => s.saveState);
  const sidebarOpen = useApp((s) => s.sidebarOpen);
  const symbolsOpen = useApp((s) => s.symbolsOpen);
  const { select, set } = useApp.getState();
  const path = pagePath(pages, currentId);
  const dark = useIsDark();

  return (
    <header className={"topbar" + (sidebarOpen ? "" : " no-sidebar")} data-tauri-drag-region>
      <button
        type="button"
        className="icon-btn"
        onClick={() => set({ sidebarOpen: !sidebarOpen })}
        title={`Mostrar/ocultar barra lateral (${kbd("⌘\\")})`}
        aria-label="Mostrar/ocultar barra lateral"
      >
        <PanelLeft size={17} />
      </button>
      <nav className="breadcrumb" aria-label="Caminho da página" data-tauri-drag-region>
        {path.map((p, i) => (
          <span key={p.id} className="crumb">
            {i > 0 && <ChevronRight size={13} className="crumb-sep" />}
            <button type="button" onClick={() => select(p.id)}>
              {p.icon && <span>{p.icon}</span>} {p.title || "Sem título"}
            </button>
          </span>
        ))}
      </nav>
      <span className="spacer" data-tauri-drag-region />
      <span className={"save-state is-" + saveState} aria-live="polite">
        {saveState === "saving" && (<><Loader2 size={13} className="spin" /> Salvando…</>)}
        {saveState === "saved" && (<><Check size={13} /> Salvo</>)}
        {saveState === "error" && (<><CloudOff size={13} /> Erro ao salvar</>)}
      </span>
      <PomodoroButton />
      <button
        type="button"
        className="icon-btn theme-toggle"
        onClick={() => toggleTheme(dark)}
        title={`${dark ? "Modo claro" : "Modo escuro"} (${kbd("⌘⇧L")})`}
        aria-label={dark ? "Mudar para o modo claro" : "Mudar para o modo escuro"}
      >
        {dark ? <Sun size={17} /> : <Moon size={17} />}
      </button>
      <button
        type="button"
        className={"btn ghost" + (symbolsOpen ? " is-on" : "")}
        onClick={() => set({ symbolsOpen: !symbolsOpen })}
        title={`Paleta de símbolos matemáticos (${kbd("⌘⇧S")})`}
      >
        <Sigma size={16} /> Símbolos
      </button>
      <Menu.Root>
        <Menu.Trigger asChild>
          <button type="button" className="btn ghost" disabled={!currentId}>
            <Download size={16} /> Exportar
          </button>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content className="menu" align="end" sideOffset={6}>
            <Menu.Item className="menu-item" onSelect={() => exportCurrent("pdf")}>
              <FileDown size={15} /> PDF <span className="menu-hint">texto selecionável</span>
            </Menu.Item>
            <Menu.Item className="menu-item" onSelect={() => exportCurrent("html")}>
              <FileCode2 size={15} /> HTML <span className="menu-hint">arquivo único</span>
            </Menu.Item>
            <Menu.Item className="menu-item" onSelect={() => exportCurrent("md")}>
              <FileType2 size={15} /> Markdown <span className="menu-hint">+ desenhos em SVG</span>
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </header>
  );
}
