import * as Tooltip from "@radix-ui/react-tooltip";
import { FilePlus2 } from "lucide-react";
import { useEffect } from "react";
import { Toaster } from "sonner";
import { CommandPalette } from "./components/CommandPalette";
import { PromptDialog } from "./components/PromptDialog";
import { TableSizeDialog } from "./editor/table/TableSizeDialog";
import { SettingsDialog } from "./components/SettingsDialog";
import { Sidebar } from "./components/Sidebar";
import { SymbolsPanel } from "./components/SymbolsPanel";
import { Topbar } from "./components/Topbar";
import { DrawingEditor } from "./editor/diagram/DrawingEditor";
import { MathEditorDialog } from "./editor/math/MathEditorDialog";
import { PageView } from "./editor/PageView";
import { exportCurrent } from "./export/actions";
import { seedWelcome } from "./welcome";
import { upgradeGuide } from "./guide";
import { api, isTauri } from "./lib/api";
import { toggleTheme, useIsDark } from "./lib/theme";
import { flushAll, useApp } from "./lib/store";
import { isMac } from "./lib/platform";
import { usePomodoro } from "./pomodoro/store";

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      const { set, createPage, paletteOpen, sidebarOpen, symbolsOpen } = useApp.getState();
      if (k === "k" && !e.shiftKey) {
        e.preventDefault();
        set({ paletteOpen: !paletteOpen });
      } else if (k === "n" && !e.shiftKey) {
        e.preventDefault();
        void createPage(null);
      } else if (k === "\\") {
        e.preventDefault();
        set({ sidebarOpen: !sidebarOpen });
      } else if (k === "l" && e.shiftKey) {
        e.preventDefault();
        toggleTheme(document.documentElement.dataset.theme === "dark");
      } else if (k === "s" && e.shiftKey) {
        e.preventDefault();
        set({ symbolsOpen: !symbolsOpen });
      } else if (k === "s") {
        // Salvamento é automático; ⌘S só força a gravação imediata.
        e.preventDefault();
        void flushAll();
      } else if (k === "p" && e.shiftKey) {
        e.preventDefault();
        usePomodoro.getState().toggle();
      } else if (k === "p" && !e.shiftKey) {
        e.preventDefault();
        void exportCurrent("pdf");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Relógio do pomodoro: conclui a etapa na hora certa, em qualquer página. */
function usePomodoroClock() {
  useEffect(() => {
    const tick = () => usePomodoro.getState().tick(Date.now());
    const id = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
}

/** Salva tudo antes de a janela fechar. */
function useFlushOnClose() {
  useEffect(() => {
    if (!isTauri) return;
    let unlisten: (() => void) | undefined;
    let closing = false;
    let unlistenQuit: (() => void) | undefined;
    void Promise.all([import("@tauri-apps/api/window"), import("@tauri-apps/api/event"), import("@tauri-apps/api/core")]).then(
      async ([{ getCurrentWindow }, { listen }, { invoke }]) => {
        const win = getCurrentWindow();
        unlisten = await win.onCloseRequested(async (event) => {
          if (closing) return;
          event.preventDefault();
          closing = true;
          await flushAll();
          await win.destroy();
        });
        // ⌘Q: o Rust espera esta janela salvar antes de encerrar.
        unlistenQuit = await listen("lousa://flush-and-quit", async () => {
          await flushAll();
          await invoke("finish_quit");
        });
      },
    );
    return () => {
      unlisten?.();
      unlistenQuit?.();
    };
  }, []);
}

function EmptyState() {
  const createPage = useApp((s) => s.createPage);
  return (
    <div className="empty-state">
      <p>Nenhuma página aberta.</p>
      <button type="button" className="btn primary" onClick={() => createPage(null)}>
        <FilePlus2 size={16} /> Nova página
      </button>
    </div>
  );
}

export function App() {
  const ready = useApp((s) => s.ready);
  const currentId = useApp((s) => s.currentId);
  const sidebarOpen = useApp((s) => s.sidebarOpen);
  const symbolsOpen = useApp((s) => s.symbolsOpen);
  const settings = useApp((s) => s.settings);
  const dark = useIsDark();

  useShortcuts();

  usePomodoroClock();
  useFlushOnClose();

  useEffect(() => {
    void useApp.getState().init(seedWelcome, upgradeGuide);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    // Lido pelo script do index.html para pintar a primeira tela já no tema certo.
    localStorage.setItem("lousa.themeEffective", dark ? "dark" : "light");
    root.dataset.font = settings.font;
    root.dataset.wide = String(settings.wide);
    root.dataset.platform = isTauri ? (isMac ? "mac" : "desktop") : "web";
    root.style.setProperty("--doc-size", `${settings.fontSize}px`);
  }, [dark, settings]);

  useEffect(() => {
    const title = useApp.getState().pages.find((p) => p.id === currentId)?.title;
    document.title = title ? `${title} — Lousa` : "Lousa";
  }, [currentId]);

  // Guarda referência para depuração no navegador.
  useEffect(() => {
    (window as unknown as { lousaApi: typeof api }).lousaApi = api;
  }, []);

  return (
    <Tooltip.Provider delayDuration={400}>
      <div className={"app" + (sidebarOpen ? "" : " sidebar-hidden") + (symbolsOpen ? " symbols-open" : "")}>
        {sidebarOpen && <Sidebar />}
        <main className="main">
          <Topbar />
          <div className="scroller">
            {!ready ? <div className="page-loading" aria-busy="true" /> : currentId ? <PageView id={currentId} /> : <EmptyState />}
          </div>
        </main>
        {symbolsOpen && <SymbolsPanel />}
      </div>
      <CommandPalette />
      <SettingsDialog />
      <PromptDialog />
      <TableSizeDialog />
      <MathEditorDialog />
      <DrawingEditor dark={dark} />
      <Toaster position="bottom-right" theme={dark ? "dark" : "light"} richColors closeButton />
    </Tooltip.Provider>
  );
}
