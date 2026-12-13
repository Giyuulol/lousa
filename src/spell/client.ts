import { TECH_WORDS } from "./techWords";
import { accentFix, matchCase } from "./words";
import type { SpellRequest } from "./spell.worker";

/**
 * Lado da tela do corretor: guarda o que já foi conferido, o dicionário pessoal e fala com o
 * Hunspell (num worker; se o worker não abrir, no próprio app).
 */

type Payload = { [K in SpellRequest["type"]]: Omit<Extract<SpellRequest, { type: K }>, "id" | "type"> };

interface Backend {
  call<T>(type: SpellRequest["type"], data: Payload[SpellRequest["type"]], transfer?: Transferable[]): Promise<T>;
}

const USER_WORDS_KEY = "lousa.dictionary";
const DICT_URL = "/vendor/dict/pt-BR";

/** palavra → está certa? */
const cache = new Map<string, boolean>();
const ignored = new Set<string>();
const listeners = new Set<() => void>();
let backend: Promise<Backend> | null = null;
let userWords: string[] = loadUserWords();

function loadUserWords(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(USER_WORDS_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((w): w is string => typeof w === "string") : [];
  } catch {
    return [];
  }
}

function saveUserWords() {
  localStorage.setItem(USER_WORDS_KEY, JSON.stringify(userWords));
}

const notify = () => listeners.forEach((fn) => fn());

async function loadDictionary(): Promise<{ aff: ArrayBuffer; dic: ArrayBuffer }> {
  const get = async (ext: string) => {
    const res = await fetch(`${DICT_URL}.${ext}`);
    if (!res.ok) throw new Error(`dicionário não encontrado (${res.status})`);
    return res.arrayBuffer();
  };
  const [aff, dic] = await Promise.all([get("aff"), get("dic")]);
  return { aff, dic };
}

function workerBackend(): Backend {
  const worker = new Worker(new URL("./spell.worker.ts", import.meta.url), { type: "module" });
  let next = 1;
  const pending = new Map<number, { resolve(v: unknown): void; reject(e: Error): void }>();
  worker.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: string }>) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    pending.delete(e.data.id);
    if (e.data.error) p.reject(new Error(e.data.error));
    else p.resolve(e.data.result);
  };
  worker.onerror = (e) => {
    for (const p of pending.values()) p.reject(new Error(e.message || "falha no worker do corretor"));
    pending.clear();
  };
  return {
    call: (type, data, transfer = []) =>
      new Promise((resolve, reject) => {
        const id = next++;
        pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
        worker.postMessage({ id, type, ...data }, transfer);
      }),
  };
}

/** Plano B: o mesmo motor rodando no app, se o sistema não deixar abrir o worker. */
async function localBackend(): Promise<Backend> {
  const { createEngine } = await import("./engine");
  let engine: Awaited<ReturnType<typeof createEngine>> | null = null;
  return {
    call: async <T,>(type: SpellRequest["type"], data: Payload[SpellRequest["type"]]) => {
      const d = data as Record<string, unknown>;
      if (type === "init") {
        engine = await createEngine(new Uint8Array(d.aff as ArrayBuffer), new Uint8Array(d.dic as ArrayBuffer), d.extra as string[]);
        return true as T;
      }
      if (!engine) throw new Error("corretor ainda não carregou");
      if (type === "check") return (d.words as string[]).map((w) => engine!.check(w)) as T;
      if (type === "suggest") return engine.suggest(d.word as string) as T;
      if (type === "add") engine.add(d.word as string);
      else engine.remove(d.word as string);
      return true as T;
    },
  };
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error("tempo esgotado")), ms))]);
}

async function start(): Promise<Backend> {
  const extra = [...TECH_WORDS, ...userWords];
  try {
    const files = await loadDictionary();
    const b = workerBackend();
    await withTimeout(b.call("init", { ...files, extra }, [files.aff, files.dic]), 20000);
    return b;
  } catch (err) {
    console.warn("Corretor: worker indisponível, usando o app", err);
    const files = await loadDictionary();
    const b = await localBackend();
    await b.call("init", { ...files, extra });
    return b;
  }
}

function ensure(): Promise<Backend> {
  if (!backend) {
    backend = start();
    backend.catch((err) => {
      console.error("Corretor ortográfico indisponível", err);
      backend = null;
    });
  }
  return backend;
}

/** Sabe dizer agora se a palavra está certa? `undefined` = ainda não conferida. */
export function spellStatus(word: string): boolean | undefined {
  if (ignored.has(word)) return true;
  return cache.get(word);
}

/** Confere as palavras que ainda não estão no cache e avisa quem estiver ouvindo. */
export async function checkWords(words: string[]): Promise<void> {
  const unknown = [...new Set(words)].filter((w) => !cache.has(w));
  if (!unknown.length) return;
  try {
    const b = await ensure();
    const results = await b.call<boolean[]>("check", { words: unknown });
    unknown.forEach((w, i) => cache.set(w, results[i]));
  } catch {
    // Sem dicionário, nada fica sublinhado (melhor que marcar tudo de vermelho).
    unknown.forEach((w) => cache.set(w, true));
  }
  notify();
}

/** Sugestões de correção, já com a caixa da palavra original (Nao → Não). */
export async function suggestionsFor(word: string): Promise<string[]> {
  try {
    const b = await ensure();
    const lower = word.toLowerCase();
    const list = await b.call<string[]>("suggest", { word: lower === word ? word : lower });
    const out = list.map((s) => (s.toLowerCase() === s ? matchCase(word, s) : s));
    return [...new Set(out)].filter((s) => s !== word);
  } catch {
    return [];
  }
}

/** Correção automática segura (só acento): devolve a palavra corrigida ou null. */
export async function autoFix(word: string): Promise<string | null> {
  if (spellStatus(word) === undefined) await checkWords([word]);
  if (spellStatus(word) !== false) return null;
  try {
    const b = await ensure();
    return accentFix(word, await b.call<string[]>("suggest", { word: word.toLowerCase() }));
  } catch {
    return null;
  }
}

export async function addToDictionary(word: string): Promise<void> {
  if (!userWords.includes(word)) {
    userWords = [...userWords, word].sort((a, b) => a.localeCompare(b, "pt-BR"));
    saveUserWords();
  }
  cache.set(word, true);
  notify();
  try {
    await (await ensure()).call("add", { word });
  } catch {
    /* fica salvo e entra na próxima abertura */
  }
}

export async function removeFromDictionary(word: string): Promise<void> {
  userWords = userWords.filter((w) => w !== word);
  saveUserWords();
  cache.delete(word);
  try {
    await (await ensure()).call("remove", { word });
  } catch {
    /* sem dicionário carregado: nada a remover */
  }
  notify();
}

export function getUserWords(): string[] {
  return userWords;
}

/** Deixa de marcar a palavra até o app fechar. */
export function ignoreWord(word: string): void {
  ignored.add(word);
  notify();
}

export function onSpellChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
