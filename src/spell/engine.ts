import { getModuleLoader } from "emscripten-wasm-loader";
import runtime from "hunspell-asm/dist/esm/lib/browser/hunspell.js";
import { vowelVariants } from "./words";

/**
 * Hunspell compilado para WebAssembly (pacote hunspell-asm, MIT) com o dicionário VERO
 * (português do Brasil, o mesmo do LibreOffice).
 *
 * A ligação com as funções em C é feita aqui, no mesmo formato do hunspellLoader do pacote:
 * o loader original importa dependências CommonJS com `import * as`, o que quebra no Vite.
 */

/** O que o runtime do Emscripten expõe e é usado aqui. */
interface AsmModule {
  cwrap(name: string, ret: "number" | null, args: string[]): (...args: number[]) => number;
  FS: { mkdir(path: string): void; writeFile(path: string, data: Uint8Array, opts?: { encoding: "binary" }): void };
  allocateUTF8(s: string): number;
  _malloc(size: number): number;
  _free(ptr: number): void;
  getValue(ptr: number, type: "*"): number;
  UTF8ToString(ptr: number): string;
}

export interface SpellEngine {
  check(word: string): boolean;
  suggest(word: string): string[];
  add(word: string): void;
  remove(word: string): void;
}

export async function createEngine(aff: Uint8Array, dic: Uint8Array, extra: string[]): Promise<SpellEngine> {
  // O módulo do Emscripten tem um método `then`: devolvido direto de uma Promise, ela tentaria
  // "esperar" por ele para sempre (a página trava). Por isso ele viaja dentro de um objeto.
  const { asm } = (await getModuleLoader((m: unknown) => ({ asm: m }), runtime as never)()) as { asm: AsmModule };
  const { cwrap, FS, allocateUTF8, _malloc, _free, getValue, UTF8ToString } = asm;

  const fn = {
    create: cwrap("Hunspell_create", "number", ["number", "number"]),
    spell: cwrap("Hunspell_spell", "number", ["number", "number"]),
    suggest: cwrap("Hunspell_suggest", "number", ["number", "number", "number"]),
    freeList: cwrap("Hunspell_free_list", null, ["number", "number", "number"]),
    add: cwrap("Hunspell_add", "number", ["number", "number"]),
    remove: cwrap("Hunspell_remove", "number", ["number", "number"]),
  };

  FS.mkdir("/dict");
  FS.writeFile("/dict/pt-BR.aff", aff, { encoding: "binary" });
  FS.writeFile("/dict/pt-BR.dic", dic, { encoding: "binary" });
  const handle = fn.create(allocateUTF8("/dict/pt-BR.aff"), allocateUTF8("/dict/pt-BR.dic"));

  /** Passa a palavra como string C e libera a memória depois. */
  const withWord = <T,>(word: string, call: (ptr: number) => T): T => {
    const ptr = allocateUTF8(word.normalize());
    try {
      return call(ptr);
    } finally {
      _free(ptr);
    }
  };

  const spell = (word: string) => withWord(word, (p) => fn.spell(handle, p)) !== 0;

  const suggest = (word: string): string[] => {
    const listPtr = _malloc(4);
    try {
      const count = withWord(word, (p) => fn.suggest(handle, listPtr, p));
      if (count <= 0) return [];
      const items = getValue(listPtr, "*");
      const out = Array.from({ length: count }, (_, i) => UTF8ToString(getValue(items + i * 4, "*")));
      fn.freeList(handle, listPtr, count);
      return out;
    } finally {
      _free(listPtr);
    }
  };

  for (const w of extra) withWord(w, (p) => fn.add(handle, p));

  return {
    check(word) {
      if (spell(word)) return true;
      // Compostos e contrações que o dicionário não lista inteiros (árvore-rubro-negra, d'água): vale cada parte.
      const parts = word.split(/[-'’]/).filter((p) => p.length > 1);
      return parts.length > 1 && parts.every(spell);
    },
    // Variantes de vogal/acento primeiro (simbulos → símbolos), depois as do Hunspell.
    suggest: (word) => [...new Set([...vowelVariants(word, spell), ...suggest(word)])].slice(0, 8),
    add: (word) => void withWord(word, (p) => fn.add(handle, p)),
    remove: (word) => void withWord(word, (p) => fn.remove(handle, p)),
  };
}
