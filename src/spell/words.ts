/** Regras do corretor que não dependem do dicionário (e por isso têm teste próprio). */

/** Pedaços de texto candidatos a palavra: letras, números e _ (para reconhecer identificadores). */
const TOKEN = /[\p{L}\p{M}\p{N}_]+(?:[-'’][\p{L}\p{M}\p{N}_]+)*/gu;
const ONLY_LETTERS = /^[\p{L}\p{M}]+(?:[-'’][\p{L}\p{M}]+)*$/u;
const LATIN = /^[\p{Script=Latin}\p{M}'’-]+$/u;

export interface FoundWord {
  word: string;
  index: number;
}

/** Palavras do texto, com a posição de cada uma. Identificadores (n2, var_1) ficam de fora. */
export function findWords(text: string): FoundWord[] {
  const out: FoundWord[] = [];
  for (const m of text.matchAll(TOKEN)) {
    if (ONLY_LETTERS.test(m[0])) out.push({ word: m[0], index: m.index ?? 0 });
  }
  return out;
}

/** Vale a pena conferir? Siglas (SQL), camelCase (JavaScript), letras soltas e grego ficam de fora. */
export function shouldCheck(word: string): boolean {
  if ([...word].length < 2) return false;
  if (!LATIN.test(word)) return false;
  if (word === word.toUpperCase()) return false;
  if (/\p{Ll}\p{Lu}/u.test(word)) return false;
  // Cadeias sobre o alfabeto {a, b, c} (aabb, bab), comuns em Linguagens Formais. As palavras de
  // verdade feitas só dessas letras (aba, baba) já estão certas, então nada se perde.
  if (/^[abc]+$/i.test(word)) return false;
  return true;
}

export function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
}

/** Copia a caixa de `source` (Nao, NAO, nao) para `target`. */
export function matchCase(source: string, target: string): string {
  if (source.length > 1 && source === source.toUpperCase()) return target.toUpperCase();
  const first = source[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) return target[0].toUpperCase() + target.slice(1);
  return target;
}

/**
 * Correção automática segura: só quando a melhor sugestão é a mesma palavra com acento
 * (nao → não, tambem → também). Recebe as sugestões do dicionário para a palavra em minúsculas.
 */
export function accentFix(word: string, suggestions: string[]): string | null {
  const lower = word.toLowerCase();
  const first = suggestions.find((s) => s.toLowerCase() !== lower);
  if (!first) return null;
  const candidate = first.toLowerCase();
  if (stripAccents(candidate) !== stripAccents(lower)) return null;
  return matchCase(word, candidate);
}

const VOWELS = "aáàâãeéêiíoóôõuúü";
const SWAPS: Record<string, string[]> = { c: ["ç"], "ç": ["c"] };
for (const v of VOWELS) SWAPS[v] = [...VOWELS].filter((o) => o !== v);

/**
 * Palavras válidas a até `maxEdits` trocas de vogal/acento (ou c↔ç) de distância — o erro mais comum
 * de quem digita em português (simbulos → símbolos, acao → ação). As que só mudam o acento vêm primeiro.
 */
export function vowelVariants(word: string, isValid: (w: string) => boolean, maxEdits = 2): string[] {
  const chars = [...word];
  if (chars.length > 20) return [];
  const slots = chars.flatMap((c, i) => (SWAPS[c] ? [i] : []));
  const base = stripAccents(word);
  const seen = new Set([word]);
  const accentOnly: string[] = [];
  const others: string[] = [];
  const consider = (candidate: string[]) => {
    const w = candidate.join("");
    if (seen.has(w)) return;
    seen.add(w);
    if (isValid(w)) (stripAccents(w) === base ? accentOnly : others).push(w);
  };
  for (const i of slots) {
    for (const r of SWAPS[chars[i]]) consider(chars.map((c, k) => (k === i ? r : c)));
  }
  if (maxEdits >= 2) {
    for (let x = 0; x < slots.length; x++) {
      for (let y = x + 1; y < slots.length; y++) {
        const [i, j] = [slots[x], slots[y]];
        for (const r1 of SWAPS[chars[i]]) {
          for (const r2 of SWAPS[chars[j]]) consider(chars.map((c, k) => (k === i ? r1 : k === j ? r2 : c)));
        }
      }
    }
  }
  return [...accentOnly, ...others];
}
