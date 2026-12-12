import { Command } from "cmdk";
import { Compass, FilePlus2, Timer, FileText, Moon, PanelLeft, Settings, Sigma, Sun, TextSearch } from "lucide-react";
import { useEffect, useState } from "react";
import { exportCurrent } from "../export/actions";
import { openGuide } from "../guide";
import { usePomodoro } from "../pomodoro/store";
import { api } from "../lib/api";
import { pagePath, useApp } from "../lib/store";
import { normalize } from "../lib/text";
import { toggleTheme, useIsDark } from "../lib/theme";
import type { SearchHit } from "../lib/types";

/** ⌘K: pular para páginas, busca no conteúdo e ações rápidas. */
export function CommandPalette() {
  const open = useApp((s) => s.paletteOpen);
  const pages = useApp((s) => s.pages);
  const dark = useIsDark();
  const { set, select, createPage } = useApp.getState();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    if (!query.trim()) return setHits([]);
    let alive = true;
    const t = setTimeout(() => {
      api.searchPages(query).then((h) => alive && setHits(h)).catch(() => {});
    }, 150);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query]);

  const close = () => set({ paletteOpen: false });
  const run = (fn: () => void) => () => {
    close();
    fn();
  };

  const q = normalize(query);
  const titleMatches = pages.filter((p) => normalize(p.title).includes(q)).slice(0, 8);
  const contentHits = hits.filter((h) => !titleMatches.some((t) => t.id === h.id));
  const crumbs = (id: string) =>
    pagePath(pages, id)
      .slice(0, -1)
      .map((p) => p.title)
      .join(" / ");

  return (
    <Command.Dialog
      open={open}
      onOpenChange={(o) => set({ paletteOpen: o })}
      label="Buscar e comandos"
      shouldFilter={false}
      className="cmdk"
      overlayClassName="dialog-overlay"
      contentClassName="cmdk-content"
    >
      <Command.Input value={query} onValueChange={setQuery} placeholder="Buscar páginas e conteúdo, ou digite um comando…" />
      <Command.List>
        <Command.Empty>Nada encontrado.</Command.Empty>
        {titleMatches.length > 0 && (
          <Command.Group heading="Páginas">
            {titleMatches.map((p) => (
              <Command.Item key={p.id} value={"p-" + p.id} onSelect={run(() => select(p.id))}>
                <span className="cmdk-icon">{p.icon || <FileText size={15} />}</span>
                <span className="cmdk-title">{p.title || "Sem título"}</span>
                {crumbs(p.id) && <span className="cmdk-sub">{crumbs(p.id)}</span>}
              </Command.Item>
            ))}
          </Command.Group>
        )}
        {contentHits.length > 0 && (
          <Command.Group heading="No conteúdo">
            {contentHits.map((h) => (
              <Command.Item key={h.id} value={"c-" + h.id} onSelect={run(() => select(h.id))}>
                <span className="cmdk-icon"><TextSearch size={15} /></span>
                <span className="cmdk-col">
                  <span className="cmdk-title">{h.title || "Sem título"}</span>
                  <span className="cmdk-snippet">{h.snippet}</span>
                </span>
              </Command.Item>
            ))}
          </Command.Group>
        )}
        <Command.Group heading="Ações">
          <Command.Item value="nova" onSelect={run(() => createPage(null, query.trim() || "Sem título"))}>
            <span className="cmdk-icon"><FilePlus2 size={15} /></span>
            {query.trim() ? `Nova página “${query.trim()}”` : "Nova página"}
          </Command.Item>
          <Command.Item value="simbolos" onSelect={run(() => set({ symbolsOpen: true }))}>
            <span className="cmdk-icon"><Sigma size={15} /></span> Abrir paleta de símbolos
          </Command.Item>
          <Command.Item value="pdf" onSelect={run(() => exportCurrent("pdf"))}>
            <span className="cmdk-icon">⇩</span> Exportar página em PDF
          </Command.Item>
          <Command.Item value="html" onSelect={run(() => exportCurrent("html"))}>
            <span className="cmdk-icon">⇩</span> Exportar página em HTML
          </Command.Item>
          <Command.Item value="md" onSelect={run(() => exportCurrent("md"))}>
            <span className="cmdk-icon">⇩</span> Exportar página em Markdown
          </Command.Item>
          <Command.Item value="tema" onSelect={run(() => toggleTheme(dark))}>
            <span className="cmdk-icon">{dark ? <Sun size={15} /> : <Moon size={15} />}</span> {dark ? "Mudar para o modo claro" : "Mudar para o modo escuro"}
          </Command.Item>
          <Command.Item value="lateral" onSelect={run(() => set({ sidebarOpen: !useApp.getState().sidebarOpen }))}>
            <span className="cmdk-icon"><PanelLeft size={15} /></span> Mostrar/ocultar barra lateral
          </Command.Item>
          <Command.Item value="pomodoro cronometro foco pausa timer" onSelect={run(() => usePomodoro.getState().toggle())}>
            <span className="cmdk-icon"><Timer size={15} /></span> {usePomodoro.getState().running ? "Pausar o pomodoro" : "Começar o pomodoro"}
          </Command.Item>
          <Command.Item value="guia de comandos ajuda atalhos" onSelect={run(() => openGuide())}>
            <span className="cmdk-icon"><Compass size={15} /></span> Guia de comandos
          </Command.Item>
          <Command.Item value="config" onSelect={run(() => set({ settingsOpen: true }))}>
            <span className="cmdk-icon"><Settings size={15} /></span> Configurações
          </Command.Item>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}
