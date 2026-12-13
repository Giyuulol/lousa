import { create } from "zustand";
import { toast } from "sonner";
import { api } from "./api";
import type { PageMeta, Settings } from "./types";

const SETTINGS_KEY = "lousa.settings";
const LAST_PAGE_KEY = "lousa.lastPage";
const EXPANDED_KEY = "lousa.expanded";

const defaultSettings: Settings = {
  theme: "system",
  fontSize: 17,
  wide: false,
  font: "atkinson",
  drawingStyle: "clean",
  spellcheck: true,
  autoAccents: true,
  mathSuggest: true,
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
}

/** Funções de "salvar agora" registradas pelas páginas abertas (usadas ao fechar o app). */
const flushers = new Set<() => Promise<void>>();
export const registerFlusher = (fn: () => Promise<void>) => {
  flushers.add(fn);
  return () => void flushers.delete(fn);
};
export const flushAll = () => Promise.all([...flushers].map((f) => f().catch(() => {})));

export type SaveState = "saved" | "saving" | "error";

interface AppState {
  ready: boolean;
  pages: PageMeta[];
  currentId: string | null;
  expanded: Record<string, boolean>;
  sidebarOpen: boolean;
  symbolsOpen: boolean;
  paletteOpen: boolean;
  settingsOpen: boolean;
  saveState: SaveState;
  settings: Settings;

  init(seed: (createdId: string) => Promise<void>, upgrade?: (pages: PageMeta[]) => Promise<boolean>): Promise<void>;
  select(id: string | null): void;
  createPage(parentId?: string | null, title?: string): Promise<PageMeta>;
  renamePage(id: string, title: string): Promise<void>;
  setIcon(id: string, icon: string | null): Promise<void>;
  movePage(id: string, parentId: string | null, index: number): Promise<void>;
  trashPage(id: string): Promise<void>;
  /** Atualização local (otimista) dos metadados, ex.: ao digitar o título. */
  patchLocal(id: string, patch: Partial<PageMeta>): void;
  replacePages(pages: PageMeta[]): void;
  toggleExpanded(id: string, value?: boolean): void;
  setSaveState(s: SaveState): void;
  updateSettings(patch: Partial<Settings>): void;
  set(patch: Partial<Pick<AppState, "sidebarOpen" | "symbolsOpen" | "paletteOpen" | "settingsOpen">>): void;
}

let initPromise: Promise<void> | null = null;

/** Versões antigas tinham o tema "sépia": agora o claro já é creme. */
function migrateSettings(s: Settings): Settings {
  return (s.theme as string) === "sepia" ? { ...s, theme: "light" } : s;
}

const fail = (msg: string) => (e: unknown) => {
  console.error(e);
  toast.error(`${msg}: ${e instanceof Error ? e.message : String(e)}`);
};

export const useApp = create<AppState>((set, get) => ({
  ready: false,
  pages: [],
  currentId: null,
  expanded: loadJSON<Record<string, boolean>>(EXPANDED_KEY, {}),
  sidebarOpen: true,
  symbolsOpen: false,
  paletteOpen: false,
  settingsOpen: false,
  saveState: "saved",
  settings: migrateSettings(loadJSON(SETTINGS_KEY, defaultSettings)),

  init(seed, upgrade) {
    // Em StrictMode o efeito roda duas vezes: reaproveita a mesma inicialização.
    initPromise ??= get().ready ? Promise.resolve() : doInit(seed, upgrade);
    return initPromise;
  },

  select(id) {
    if (id) localStorage.setItem(LAST_PAGE_KEY, id);
    // Garante que a página selecionada esteja visível na árvore.
    if (id) {
      const { pages, expanded } = get();
      const next = { ...expanded };
      let cur = pages.find((p) => p.id === id);
      while (cur?.parentId) {
        next[cur.parentId] = true;
        cur = pages.find((p) => p.id === cur!.parentId);
      }
      localStorage.setItem(EXPANDED_KEY, JSON.stringify(next));
      set({ expanded: next });
    }
    set({ currentId: id });
  },

  async createPage(parentId = null, title = "Sem título") {
    const meta = await api.createPage(parentId, title);
    set({ pages: [...get().pages, meta] });
    if (parentId) get().toggleExpanded(parentId, true);
    get().select(meta.id);
    return meta;
  },

  async renamePage(id, title) {
    get().patchLocal(id, { title });
    await api.updatePageMeta(id, { title }).catch(fail("Erro ao renomear"));
  },

  async setIcon(id, icon) {
    get().patchLocal(id, { icon });
    await api.updatePageMeta(id, { icon }).catch(fail("Erro ao trocar o ícone"));
  },

  async movePage(id, parentId, index) {
    try {
      const pages = await api.movePage(id, parentId, index);
      set({ pages });
      if (parentId) get().toggleExpanded(parentId, true);
    } catch (e) {
      fail("Não foi possível mover")(e);
    }
  },

  async trashPage(id) {
    try {
      await flushAll();
      const pages = await api.trashPage(id);
      const { currentId } = get();
      const stillThere = pages.some((p) => p.id === currentId);
      set({ pages, currentId: stillThere ? currentId : pages.find((p) => !p.parentId)?.id ?? null });
      toast.success("Página movida para a lixeira do cofre (.trash)");
    } catch (e) {
      fail("Erro ao apagar")(e);
    }
  },

  patchLocal(id, patch) {
    set({ pages: get().pages.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
  },

  replacePages(pages) {
    set({ pages });
  },

  toggleExpanded(id, value) {
    const expanded = { ...get().expanded, [id]: value ?? !get().expanded[id] };
    localStorage.setItem(EXPANDED_KEY, JSON.stringify(expanded));
    set({ expanded });
  },

  setSaveState(saveState) {
    if (get().saveState !== saveState) set({ saveState });
  },

  updateSettings(patch) {
    const settings = { ...get().settings, ...patch };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    set({ settings });
  },

  set(patch) {
    set(patch);
  },
}));

/** Caminho (ancestrais) de uma página, da raiz até ela. */
export function pagePath(pages: PageMeta[], id: string | null): PageMeta[] {
  const out: PageMeta[] = [];
  let cur = pages.find((p) => p.id === id);
  while (cur) {
    out.unshift(cur);
    cur = cur.parentId ? pages.find((p) => p.id === cur!.parentId) : undefined;
  }
  return out;
}

export function childrenOf(pages: PageMeta[], parentId: string | null): PageMeta[] {
  return pages.filter((p) => (p.parentId ?? null) === parentId).sort((a, b) => a.order - b.order);
}

async function doInit(
  seed: (createdId: string) => Promise<void>,
  upgrade?: (pages: PageMeta[]) => Promise<boolean>,
): Promise<void> {
  try {
    let pages = await api.listPages();
    if (pages.length === 0) {
      const welcome = await api.createPage(null, "Bem-vindo à Lousa");
      await seed(welcome.id);
      pages = await api.listPages();
    } else if (upgrade) {
      // Antes de qualquer página abrir: o editor não pode mostrar (e salvar) a versão antiga.
      const changed = await upgrade(pages).catch((e) => (console.warn("Lousa: guia não atualizado", e), false));
      if (changed) pages = await api.listPages();
    }
    const last = localStorage.getItem(LAST_PAGE_KEY);
    const roots = pages.filter((p) => !p.parentId).sort((a, b) => a.order - b.order);
    const currentId = pages.some((p) => p.id === last) ? last : roots[0]?.id ?? null;
    useApp.setState({ pages, currentId, ready: true });
  } catch (e) {
    fail("Não foi possível abrir o cofre")(e);
    useApp.setState({ ready: true });
  }
}
