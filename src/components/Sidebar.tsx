import * as Menu from "@radix-ui/react-dropdown-menu";
import { ChevronRight, FilePlus2, FileText, MoreHorizontal, Pencil, Plus, Search, Settings, Trash2 } from "lucide-react";
import { useState, type DragEvent } from "react";
import { api } from "../lib/api";
import { childrenOf, useApp } from "../lib/store";
import type { PageMeta } from "../lib/types";
import { kbd } from "../lib/platform";

type DropZone = "before" | "inside" | "after";

function zoneFor(e: DragEvent<HTMLElement>): DropZone {
  const r = e.currentTarget.getBoundingClientRect();
  const y = e.clientY - r.top;
  if (y < r.height * 0.28) return "before";
  if (y > r.height * 0.72) return "after";
  return "inside";
}

function PageRow({ page, depth }: { page: PageMeta; depth: number }) {
  const pages = useApp((s) => s.pages);
  const currentId = useApp((s) => s.currentId);
  const expanded = useApp((s) => !!s.expanded[page.id]);
  const { select, toggleExpanded, createPage, renamePage, trashPage, movePage } = useApp.getState();
  const kids = childrenOf(pages, page.id);
  const [renaming, setRenaming] = useState(false);
  const [drop, setDrop] = useState<DropZone | null>(null);

  const onDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDrop(null);
    const draggedId = e.dataTransfer.getData("application/x-lousa-page");
    if (!draggedId || draggedId === page.id) return;
    const zone = zoneFor(e);
    if (zone === "inside") return void movePage(draggedId, page.id, childrenOf(pages, page.id).length);
    const parent = page.parentId ?? null;
    const siblings = childrenOf(pages, parent).filter((p) => p.id !== draggedId);
    const idx = siblings.findIndex((p) => p.id === page.id);
    movePage(draggedId, parent, zone === "before" ? idx : idx + 1);
  };

  return (
    <li>
      <div
        className={"tree-row" + (currentId === page.id ? " is-current" : "") + (drop ? ` drop-${drop}` : "")}
        style={{ paddingLeft: 8 + depth * 14 }}
        draggable={!renaming}
        onDragStart={(e) => {
          e.dataTransfer.setData("application/x-lousa-page", page.id);
          e.dataTransfer.effectAllowed = "move";
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("application/x-lousa-page")) return;
          e.preventDefault();
          setDrop(zoneFor(e));
        }}
        onDragLeave={() => setDrop(null)}
        onDrop={onDrop}
        onClick={() => !renaming && select(page.id)}
      >
        <button
          type="button"
          className={"tree-caret" + (expanded ? " is-open" : "") + (kids.length ? "" : " is-empty")}
          aria-label={expanded ? "Recolher" : "Expandir"}
          onClick={(e) => {
            e.stopPropagation();
            toggleExpanded(page.id);
          }}
        >
          <ChevronRight size={14} />
        </button>
        <span className="tree-icon">{page.icon || <FileText size={15} />}</span>
        {renaming ? (
          <input
            className="tree-rename"
            autoFocus
            defaultValue={page.title}
            onClick={(e) => e.stopPropagation()}
            onBlur={(e) => {
              setRenaming(false);
              const t = e.target.value.trim();
              if (t && t !== page.title) renamePage(page.id, t);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") setRenaming(false);
            }}
          />
        ) : (
          <span className="tree-title">{page.title || "Sem título"}</span>
        )}
        <span className="tree-actions" onClick={(e) => e.stopPropagation()}>
          <Menu.Root>
            <Menu.Trigger asChild>
              <button type="button" className="icon-btn tiny" aria-label="Mais ações"><MoreHorizontal size={15} /></button>
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Content className="menu" align="start" sideOffset={4}>
                <Menu.Item className="menu-item" onSelect={() => setRenaming(true)}><Pencil size={14} /> Renomear</Menu.Item>
                <Menu.Item className="menu-item" onSelect={() => createPage(page.id)}><FilePlus2 size={14} /> Nova subpágina</Menu.Item>
                <Menu.Separator className="menu-sep" />
                <Menu.Item
                  className="menu-item danger"
                  onSelect={() => {
                    const n = kids.length;
                    const msg = n ? `Mover “${page.title}” e suas subpáginas para a lixeira?` : `Mover “${page.title}” para a lixeira?`;
                    api.confirm(msg, "Mover").then((ok) => {
                      if (ok) void trashPage(page.id);
                    });
                  }}
                >
                  <Trash2 size={14} /> Mover para a lixeira
                </Menu.Item>
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
          <button type="button" className="icon-btn tiny" aria-label="Nova subpágina" title="Nova subpágina" onClick={() => createPage(page.id)}>
            <Plus size={15} />
          </button>
        </span>
      </div>
      {expanded && kids.length > 0 && (
        <ul className="tree">
          {kids.map((k) => (
            <PageRow key={k.id} page={k} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function Sidebar() {
  const pages = useApp((s) => s.pages);
  const { createPage, set } = useApp.getState();
  const roots = childrenOf(pages, null);
  const [dropRoot, setDropRoot] = useState(false);

  return (
    <aside className="sidebar" aria-label="Páginas">
      <div className="sidebar-top" data-tauri-drag-region />
      <div className="sidebar-actions">
        <button type="button" className="side-btn" onClick={() => set({ paletteOpen: true })}>
          <Search size={15} /> Buscar <kbd>{kbd("⌘K")}</kbd>
        </button>
        <button type="button" className="side-btn" onClick={() => createPage(null)}>
          <FilePlus2 size={15} /> Nova página <kbd>{kbd("⌘N")}</kbd>
        </button>
      </div>
      <div className="sidebar-label">Páginas</div>
      <nav className="sidebar-tree">
        <ul className="tree">
          {roots.map((p) => (
            <PageRow key={p.id} page={p} depth={0} />
          ))}
        </ul>
        <div
          className={"tree-root-drop" + (dropRoot ? " is-over" : "")}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("application/x-lousa-page")) return;
            e.preventDefault();
            setDropRoot(true);
          }}
          onDragLeave={() => setDropRoot(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDropRoot(false);
            const id = e.dataTransfer.getData("application/x-lousa-page");
            if (id) useApp.getState().movePage(id, null, roots.filter((r) => r.id !== id).length);
          }}
        >
          {dropRoot ? "Soltar na raiz" : ""}
        </div>
      </nav>
      <div className="sidebar-footer">
        <button type="button" className="side-btn" onClick={() => set({ settingsOpen: true })}>
          <Settings size={15} /> Configurações
        </button>
      </div>
    </aside>
  );
}
