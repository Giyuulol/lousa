/**
 * Ponte com o núcleo em Rust (Tauri). Fora do Tauri (navegador, para testes de interface)
 * usa localStorage com o mesmo comportamento básico.
 */
import { invoke } from "@tauri-apps/api/core";
import type { ExportAsset } from "../export/toMarkdown";
import { normalize } from "./text";
import type { PageData, PageMeta, SavePayload, SearchHit } from "./types";

export const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export interface Backend {
  listPages(): Promise<PageMeta[]>;
  createPage(parentId: string | null, title: string): Promise<PageMeta>;
  loadPage(id: string): Promise<PageData>;
  savePage(p: SavePayload): Promise<PageMeta>;
  updatePageMeta(id: string, patch: { title?: string; icon?: string | null }): Promise<PageMeta>;
  movePage(id: string, parentId: string | null, index: number): Promise<PageMeta[]>;
  trashPage(id: string): Promise<PageMeta[]>;
  searchPages(query: string): Promise<SearchHit[]>;
  vaultPath(): Promise<string>;
  chooseVaultFolder(): Promise<PageMeta[] | null>;
  revealVault(): Promise<void>;
  /** Abre o diálogo "Salvar" e devolve o caminho escolhido (ou null). */
  saveDialog(defaultName: string, ext: string, label: string): Promise<string | null>;
  writeTextFile(path: string, contents: string): Promise<void>;
  writeMarkdownBundle(path: string, markdown: string, assets: ExportAsset[]): Promise<void>;
  printPage(): Promise<void>;
  /** Confirmação nativa (sim/não). */
  confirm(message: string, okLabel: string): Promise<boolean>;
}

const tauriBackend: Backend = {
  listPages: () => invoke("list_pages"),
  createPage: (parentId, title) => invoke("create_page", { parentId, title }),
  loadPage: (id) => invoke("load_page", { id }),
  savePage: (p) => invoke("save_page", { ...p }),
  updatePageMeta: (id, patch) =>
    invoke("update_page_meta", {
      id,
      title: patch.title ?? null,
      icon: patch.icon === undefined ? null : patch.icon ?? "",
    }),
  movePage: (id, parentId, index) => invoke("move_page", { id, parentId, index }),
  trashPage: (id) => invoke("trash_page", { id }),
  searchPages: (query) => invoke("search_pages", { query }),
  vaultPath: () => invoke("vault_path"),
  async chooseVaultFolder() {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const dir = await open({ directory: true, title: "Escolha a pasta do cofre de notas" });
    if (!dir || Array.isArray(dir)) return null;
    return invoke<PageMeta[]>("set_vault_path", { path: dir });
  },
  async revealVault() {
    const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
    const path = await invoke<string>("vault_path");
    await revealItemInDir(path + "/workspace.json");
  },
  async saveDialog(defaultName, ext, label) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const path = await save({ defaultPath: `${defaultName}.${ext}`, filters: [{ name: label, extensions: [ext] }] });
    return path ?? null;
  },
  writeTextFile: (path, contents) => invoke("write_text_file", { path, contents }),
  writeMarkdownBundle: (path, markdown, assets) => invoke("write_markdown_bundle", { path, markdown, assets }),
  printPage: () => invoke("print_page"),
  async confirm(message, okLabel) {
    const { ask } = await import("@tauri-apps/plugin-dialog");
    return ask(message, { title: "Lousa", kind: "warning", okLabel, cancelLabel: "Cancelar" });
  },
};

// ---------- Modo navegador (sem Tauri): localStorage ----------

const LS_PAGES = "lousa.pages";
const lsPage = (id: string) => `notas.page.${id}`;
const readPages = (): PageMeta[] => JSON.parse(localStorage.getItem(LS_PAGES) ?? "[]");
const writePages = (p: PageMeta[]) => localStorage.setItem(LS_PAGES, JSON.stringify(p));
const emptyDoc = { type: "doc", content: [{ type: "paragraph" }] };

function download(name: string, contents: string | Blob, type = "text/plain") {
  const blob = contents instanceof Blob ? contents : new Blob([contents], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function descendants(pages: PageMeta[], id: string): string[] {
  const out: string[] = [];
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const p of pages) if (p.parentId === cur) { out.push(p.id); stack.push(p.id); }
  }
  return out;
}

const browserBackend: Backend = {
  async listPages() { return readPages(); },
  async createPage(parentId, title) {
    const pages = readPages();
    const siblings = pages.filter((p) => (p.parentId ?? null) === parentId);
    const now = Date.now();
    const meta: PageMeta = {
      id: crypto.randomUUID(), title, icon: null, parentId,
      order: siblings.length ? Math.max(...siblings.map((s) => s.order)) + 1 : 0, createdAt: now, updatedAt: now,
    };
    writePages([...pages, meta]);
    localStorage.setItem(lsPage(meta.id), JSON.stringify({ content: emptyDoc, text: "" }));
    return meta;
  },
  async loadPage(id) {
    const meta = readPages().find((p) => p.id === id);
    if (!meta) throw new Error("página não encontrada");
    const raw = JSON.parse(localStorage.getItem(lsPage(id)) ?? "null");
    return { meta, content: raw?.content ?? emptyDoc };
  },
  async savePage({ id, title, icon, content, text }) {
    const pages = readPages();
    const meta = pages.find((p) => p.id === id);
    if (!meta) throw new Error("página não encontrada");
    Object.assign(meta, { title, icon: icon || null, updatedAt: Date.now() });
    writePages(pages);
    localStorage.setItem(lsPage(id), JSON.stringify({ content, text }));
    return meta;
  },
  async updatePageMeta(id, patch) {
    const pages = readPages();
    const meta = pages.find((p) => p.id === id)!;
    if (patch.title !== undefined) meta.title = patch.title;
    if (patch.icon !== undefined) meta.icon = patch.icon || null;
    writePages(pages);
    return meta;
  },
  async movePage(id, parentId, index) {
    const pages = readPages();
    if (parentId && (parentId === id || descendants(pages, id).includes(parentId))) throw new Error("movimento inválido");
    const me = pages.find((p) => p.id === id)!;
    const sibs = pages.filter((p) => (p.parentId ?? null) === parentId && p.id !== id).sort((a, b) => a.order - b.order);
    sibs.splice(Math.min(index, sibs.length), 0, me);
    sibs.forEach((s, i) => (s.order = i));
    me.parentId = parentId;
    writePages(pages);
    return pages;
  },
  async trashPage(id) {
    const pages = readPages();
    const ids = new Set([id, ...descendants(pages, id)]);
    ids.forEach((i) => localStorage.removeItem(lsPage(i)));
    const left = pages.filter((p) => !ids.has(p.id));
    writePages(left);
    return left;
  },
  async searchPages(query) {
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return readPages()
      .map((p) => {
        const text: string = JSON.parse(localStorage.getItem(lsPage(p.id)) ?? "{}").text ?? "";
        const hay = normalize(p.title + " " + text);
        if (!terms.every((t) => hay.includes(t))) return null;
        const i = normalize(text).indexOf(terms[0]);
        return { id: p.id, title: p.title, snippet: text.slice(Math.max(0, i - 40), i + 100) };
      })
      .filter((x): x is SearchHit => x !== null);
  },
  async vaultPath() { return "localStorage (modo navegador)"; },
  async chooseVaultFolder() { return null; },
  async revealVault() {},
  async saveDialog(defaultName, ext) { return `${defaultName}.${ext}`; },
  async writeTextFile(path, contents) {
    download(path, contents, path.endsWith(".html") ? "text/html" : "text/plain");
  },
  async writeMarkdownBundle(path, markdown, assets) {
    const dir = path.replace(/\.md$/, "") + "_arquivos";
    download(path, markdown.replaceAll("__ASSETS__", encodeURIComponent(dir)), "text/markdown");
    for (const a of assets) {
      const blob = a.base64
        ? new Blob([Uint8Array.from(atob(a.content), (c) => c.charCodeAt(0))])
        : new Blob([a.content], { type: "image/svg+xml" });
      download(a.name, blob);
    }
  },
  async printPage() { window.print(); },
  async confirm(message) { return window.confirm(message); },
};

export const api: Backend = isTauri ? tauriBackend : browserBackend;
