/**
 * Reconhece, no texto logo antes do cursor, algo que o estudante quis escrever como fórmula
 * (3^n, a^n b^n, O(n2), "x ao quadrado", "raiz de 2", lambda…) e devolve o LaTeX sugerido.
 *
 * Regras de bom senso para não incomodar:
 * - expressões com símbolos (^, _, **, <=, O(…)) são sugeridas assim que ficam completas;
 * - frases por extenso e nomes (elevado a, lambda, q0) só depois do espaço, para não piscar a cada letra;
 * - nada de palavras soltas, datas, versões ou nomes_com_sublinhado.
 */

export interface MathSuggestion {
  /** Início do trecho a trocar (índice em `text`). */
  start: number;
  /** Fim (exclusivo) do trecho; o espaço final, se houver, fica de fora. */
  end: number;
  latex: string;
}

interface Candidate {
  start: number;
  end: number;
  latex: string;
}

const BOUNDARY = "(^|[^\\p{L}\\p{N}_])";
/** Número, letra sozinha ou algo entre parênteses. */
const ATOM = "(?:\\d+(?:[.,]\\d+)?|[A-Za-z]|\\([^()]{1,30}\\))";
/** Expoente/argumento curto: n, 10, n+1, 2n, (n+1). */
const ARG = "(?:[A-Za-z0-9]{1,3}(?:[+\\-][A-Za-z0-9]{1,3})?|\\([^()]{1,30}\\))";

/** Operadores escritos com o teclado comum e o LaTeX de cada um. */
const OPS: Record<string, string> = {
  "<=>": "\\Leftrightarrow",
  "<->": "\\leftrightarrow",
  "<=": "\\le",
  ">=": "\\ge",
  "!=": "\\ne",
  "=>": "\\Rightarrow",
  "==": "=",
  "=": "=",
  "<": "<",
  ">": ">",
  "+": "+",
  "-": "-",
  "*": "\\cdot",
  "/": "/",
  "|": "\\mid",
  "≤": "\\le",
  "≥": "\\ge",
  "≠": "\\ne",
  "→": "\\to",
  "←": "\\leftarrow",
  "↔": "\\leftrightarrow",
  "⇒": "\\Rightarrow",
  "⇔": "\\Leftrightarrow",
  "∈": "\\in",
  "∉": "\\notin",
  "⊆": "\\subseteq",
  "⊂": "\\subset",
  "∪": "\\cup",
  "∩": "\\cap",
  "×": "\\times",
  "·": "\\cdot",
};
/** Operadores que, sozinhos, já justificam sugerir a fórmula (n <= 10 → n ≤ 10). */
const TRIGGER_OPS = new Set(["<=>", "<->", "<=", ">=", "!=", "=>"]);
/** Operadores dentro de uma expressão sem espaços (2^n<=n). */
const INLINE_OPS: Array<[string, string]> = [
  ["<=>", "\\Leftrightarrow "],
  ["<->", "\\leftrightarrow "],
  ["<=", "\\le "],
  [">=", "\\ge "],
  ["!=", "\\ne "],
  ["=>", "\\Rightarrow "],
  ["ε", "\\varepsilon "],
];

const GREEK: Record<string, string> = {
  alfa: "\\alpha", alpha: "\\alpha", beta: "\\beta", gama: "\\gamma", gamma: "\\gamma", delta: "\\delta",
  epsilon: "\\varepsilon", "épsilon": "\\varepsilon", zeta: "\\zeta", eta: "\\eta", teta: "\\theta", theta: "\\theta",
  iota: "\\iota", kappa: "\\kappa", lambda: "\\lambda", mu: "\\mu", nu: "\\nu", xi: "\\xi", pi: "\\pi", rho: "\\rho",
  "rô": "\\rho", sigma: "\\sigma", tau: "\\tau", fi: "\\varphi", phi: "\\varphi", chi: "\\chi", psi: "\\psi",
  omega: "\\omega", "ômega": "\\omega",
};
/** Maiúsculas que têm forma própria em grego (Δ, Σ, Ω…). */
const GREEK_UPPER: Record<string, string> = {
  Gama: "\\Gamma", Gamma: "\\Gamma", Delta: "\\Delta", Teta: "\\Theta", Theta: "\\Theta", Lambda: "\\Lambda",
  Xi: "\\Xi", Pi: "\\Pi", Sigma: "\\Sigma", Fi: "\\Phi", Phi: "\\Phi", Psi: "\\Psi", Omega: "\\Omega", "Ômega": "\\Omega",
};

const ASYMPTOTIC: Record<string, string> = {
  O: "O", o: "o", "Θ": "\\Theta", Theta: "\\Theta", theta: "\\Theta", "Ω": "\\Omega", Omega: "\\Omega", "ω": "\\omega", omega: "\\omega",
};

// ---------------------------------------------------------------------------
// Conversão de uma expressão compacta (sem espaços) para LaTeX.

function matching(s: string, open: number, o: string, c: string): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === o) depth++;
    else if (s[i] === c && --depth === 0) return i;
  }
  return -1;
}

/** Lê o que vem depois de ^ ou _. */
function readOperand(s: string, i: number, kind: "^" | "_"): { text: string; end: number } | null {
  const ch = s[i];
  if (ch === undefined) return null;
  if (ch === "{" || ch === "(") {
    const close = matching(s, i, ch, ch === "{" ? "}" : ")");
    if (close < 0 || close === i + 1) return null;
    return { text: s.slice(i + 1, close), end: close + 1 };
  }
  if (ch === "-") {
    const r = readOperand(s, i + 1, kind);
    return r && { text: "-" + r.text, end: r.end };
  }
  if (ch === "*") return { text: "*", end: i + 1 };
  if (/\d/.test(ch)) {
    let j = i;
    while (j < s.length && /\d/.test(s[j])) j++;
    return { text: s.slice(i, j), end: j };
  }
  if (/[A-Za-z]/.test(ch)) {
    // Índices costumam ser palavras (T_max, a_ij); expoentes, uma letra só (a^nb^n).
    let j = i + 1;
    if (kind === "_") while (j < s.length && /[A-Za-z0-9]/.test(s[j])) j++;
    return { text: s.slice(i, j), end: j };
  }
  return null;
}

/** Converte "2^(n+1)", "a^nb^n", "x_i", "(ba)*"… Devolve null se a expressão estiver incompleta. */
export function convertExpr(src: string): string | null {
  const s = src.replace(/\*\*/g, "^");
  let out = "";
  let i = 0;
  outer: while (i < s.length) {
    for (const [op, tex] of INLINE_OPS) {
      if (s.startsWith(op, i)) {
        out += tex;
        i += op.length;
        continue outer;
      }
    }
    const ch = s[i];
    if (ch === "^" || ch === "_") {
      const prev = s[i - 1];
      if (prev === undefined || !/[A-Za-z0-9)}*]/.test(prev)) return null;
      const r = readOperand(s, i + 1, ch);
      if (!r) return null;
      const inner = r.text === "*" ? "*" : convertExpr(r.text);
      if (inner === null) return null;
      out += `${ch}{${inner}}`;
      i = r.end;
      continue;
    }
    if (ch === "*") {
      // Fora de "**", a estrela é a de Kleene (a*, (ab)*).
      const prev = s[i - 1];
      if (prev === undefined || !/[A-Za-z0-9)]/.test(prev)) return null;
      out += "^{*}";
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function balanced(s: string): boolean {
  let p = 0;
  let b = 0;
  for (const ch of s) {
    if (ch === "(") p++;
    else if (ch === ")" && --p < 0) return false;
    else if (ch === "{") b++;
    else if (ch === "}" && --b < 0) return false;
  }
  return p === 0 && b === 0;
}

// ---------------------------------------------------------------------------
// Regra 1: sequência de termos com símbolos (3^n, a^n b^n, n <= 2^k, a(ba)*).

type Kind = "op" | "trig" | "atom" | "other";

const TAIL_CHARS = /[A-Za-z0-9^_*+\-/=<>!(){}.|ε≤≥≠→←↔⇒⇔∈∉⊆⊂∪∩×· ]/;
const COMPOUND_ATOM = /^(?:\d+[A-Za-z]?|[A-Za-z])(?:[+\-*/](?:\d+[A-Za-z]?|[A-Za-z]))+$/;
/** Aplicação de função: f(x), T(n), 2T(n/2). */
const FUNCTION_ATOM = /^\d*[A-Za-z]\([^()]*\)$/;

function isKleene(tok: string): boolean {
  if (!/^[A-Za-z0-9()|+ε∅*]+$/.test(tok) || !tok.includes("*")) return false;
  // a*, a*b, (ab)*, a(ba)* — mas não "nota*".
  return /\)\*/.test(tok) || /(^|[^A-Za-z])[A-Za-z]\*/.test(tok);
}

function classify(tok: string): Kind {
  if (tok in OPS) return "op";
  if (!balanced(tok)) return "other";
  if (tok.includes("^") || tok.includes("**")) return convertExpr(tok) === null ? "other" : "trig";
  if (tok.includes("_")) {
    // x_1, T_max, a_{n-1} — mas não minha_variavel.
    if (!/(^|[^A-Za-z])[A-Za-z]_/.test(tok)) return "other";
    return convertExpr(tok) === null ? "other" : "trig";
  }
  if (isKleene(tok)) return convertExpr(tok) === null ? "other" : "trig";
  if (/^[A-Za-z]$/.test(tok) || /^\d+(?:[.,]\d+)?$/.test(tok) || /^\(.+\)$/.test(tok) || COMPOUND_ATOM.test(tok) || FUNCTION_ATOM.test(tok)) return "atom";
  return "other";
}

function runRule(s: string): Candidate | null {
  let tailStart = s.length;
  while (tailStart > 0 && TAIL_CHARS.test(s[tailStart - 1])) tailStart--;
  const tail = s.slice(tailStart);
  const toks: Array<{ text: string; start: number; end: number }> = [];
  for (const m of tail.matchAll(/\S+/g)) {
    const start = tailStart + (m.index ?? 0);
    toks.push({ text: m[0], start, end: start + m[0].length });
  }
  if (!toks.length) return null;

  // Pontuação de fim de frase e parênteses que só fecham o texto em volta ficam de fora.
  const last = toks[toks.length - 1];
  while (last.text.length > 1 && (last.text.endsWith(".") || (last.text.endsWith(")") && !balanced(last.text)))) {
    last.text = last.text.slice(0, -1);
    last.end--;
  }
  // Um termo grudado numa palavra com acento ("ção2^n") não é fórmula.
  const glued = (t: { start: number }) => t.start === tailStart && tailStart > 0 && /[\p{L}\p{N}]/u.test(s[tailStart - 1]);

  const kinds = toks.map((t) => {
    let text = t.text;
    // "(a^n" no meio de uma frase entre parênteses: ignora os "(" que não fecham.
    while (text.startsWith("(") && !balanced(text) && text.length > 1) text = text.slice(1);
    if (text !== t.text) {
      t.start += t.text.length - text.length;
      t.text = text;
    }
    return glued(t) ? "other" : classify(t.text);
  });

  let first = toks.length - 1;
  if (kinds[first] !== "trig" && kinds[first] !== "atom") return null;
  let triggered = kinds[first] === "trig";
  while (first > 0) {
    const pk = kinds[first - 1];
    if (pk === "op" && first >= 2 && (kinds[first - 2] === "trig" || kinds[first - 2] === "atom")) {
      if (kinds[first - 2] === "trig" || TRIGGER_OPS.has(toks[first - 1].text)) triggered = true;
      first -= 2;
      continue;
    }
    if (pk === "trig" && kinds[first] === "trig") {
      first -= 1;
      continue;
    }
    break;
  }
  if (!triggered) return null;

  const parts: string[] = [];
  for (let k = first; k < toks.length; k++) {
    const t = toks[k];
    parts.push(kinds[k] === "op" ? OPS[t.text] : (convertExpr(t.text) as string));
  }
  return { start: toks[first].start, end: last.end, latex: parts.join(" ") };
}

// ---------------------------------------------------------------------------
// Regra 2: notação assintótica — O(n2), O(n log n), Theta(n).

function convertComplexity(inner: string): string | null {
  let s = inner.trim().replace(/\*\*/g, "^");
  s = s.replace(/([A-Za-z])log([A-Za-z])/g, "$1 log $2");
  const words = s.split(/\s+/).map((w) => {
    let m = /^log_?(\d+|[A-Za-z])$/.exec(w);
    if (m && w !== "log") return `\\log_{${m[1]}}`;
    if (w === "log" || w === "lg" || w === "ln") return `\\${w}`;
    m = /^(?:sqrt|raiz)\((.+)\)$/.exec(w);
    if (m) return `\\sqrt{${convertExpr(m[1]) ?? m[1]}}`;
    // n2 → n², mas 2n continua 2n.
    w = w.replace(/(^|[^A-Za-z0-9])([A-Za-z])(\d+)(?![A-Za-z0-9])/g, "$1$2^$3");
    if (/^[A-Za-z]\d+$/.test(w)) w = w.replace(/^([A-Za-z])(\d+)$/, "$1^$2");
    const conv = convertExpr(w.replace(/\*/g, "·"));
    return conv?.replace(/·/g, " \\cdot ") ?? null;
  });
  if (words.some((w) => w === null)) return null;
  return words.join(" ");
}

function asymptoticRule(s: string): Candidate | null {
  const m = new RegExp(`${BOUNDARY}(O|o|Θ|Theta|theta|Ω|Omega|ω|omega)\\(((?:[^()]|\\([^()]*\\))+)\\)$`, "u").exec(s);
  if (!m) return null;
  const inner = convertComplexity(m[3]);
  if (inner === null) return null;
  const start = m.index + m[1].length;
  return { start, end: s.length, latex: `${ASYMPTOTIC[m[2]]}(${inner})` };
}

// ---------------------------------------------------------------------------
// Regra 3: por extenso — "3 elevado a n", "x ao quadrado", "raiz de 2", "n sobre 2".

function arg(text: string): string {
  const t = text.startsWith("(") && text.endsWith(")") ? text.slice(1, -1) : text;
  return convertExpr(t) ?? t;
}
function base(text: string): string {
  return convertExpr(text) ?? text;
}

const NATURAL: Array<[RegExp, (m: RegExpExecArray) => string]> = [
  [
    new RegExp(`${BOUNDARY}(${ATOM})\\s+elevad[oa]\\s+(?:(?:a|à|ao|na)\\s+)?(?:pot[êe]ncia\\s+(?:de\\s+)?)?(${ARG})$`, "iu"),
    (m) => `${base(m[2])}^{${arg(m[3])}}`,
  ],
  [new RegExp(`${BOUNDARY}(${ATOM})\\s+ao\\s+quadrado$`, "iu"), (m) => `${base(m[2])}^{2}`],
  [new RegExp(`${BOUNDARY}(${ATOM})\\s+ao\\s+cubo$`, "iu"), (m) => `${base(m[2])}^{3}`],
  [new RegExp(`${BOUNDARY}(raiz\\s+c[úu]bica\\s+de\\s+(${ARG}))$`, "iu"), (m) => `\\sqrt[3]{${arg(m[3])}}`],
  [new RegExp(`${BOUNDARY}(raiz\\s+(?:quadrada\\s+)?de\\s+(${ARG}))$`, "iu"), (m) => `\\sqrt{${arg(m[3])}}`],
  [new RegExp(`${BOUNDARY}(${ATOM})\\s+sobre\\s+(${ATOM})$`, "iu"), (m) => `\\frac{${arg(m[2])}}{${arg(m[3])}}`],
  [
    new RegExp(`${BOUNDARY}(log(?:aritmo)?\\s+(?:na\\s+)?base\\s+(\\d+|[A-Za-z])\\s+de\\s+(${ARG}))$`, "iu"),
    (m) => `\\log_{${m[3]}} ${arg(m[4])}`,
  ],
  [
    new RegExp(`${BOUNDARY}(log(?:aritmo)?\\s+de\\s+(${ARG})\\s+na\\s+base\\s+(\\d+|[A-Za-z]))$`, "iu"),
    (m) => `\\log_{${m[4]}} ${arg(m[3])}`,
  ],
  [new RegExp(`${BOUNDARY}(${ATOM})\\s+fatorial$`, "iu"), (m) => `${base(m[2])}!`],
];

function naturalRule(s: string): Candidate | null {
  let best: Candidate | null = null;
  for (const [re, build] of NATURAL) {
    const m = re.exec(s);
    if (!m) continue;
    const start = m.index + m[1].length;
    if (!best || start < best.start) best = { start, end: s.length, latex: build(m) };
  }
  return best;
}

// ---------------------------------------------------------------------------
// Regra 4: nomes de letras gregas e estados de autômato (q0, q1…).

function wordRule(s: string): Candidate | null {
  const m = new RegExp(`${BOUNDARY}(\\p{L}+|q\\d{1,2})$`, "u").exec(s);
  if (!m) return null;
  const word = m[2];
  const start = m.index + m[1].length;
  const state = /^q(\d{1,2})$/.exec(word);
  if (state) return { start, end: s.length, latex: `q_{${state[1]}}` };
  const tex = GREEK_UPPER[word] ?? (word === word.toLowerCase() || /^\p{Lu}\p{Ll}+$/u.test(word) ? GREEK[word.toLowerCase()] : undefined);
  return tex ? { start, end: s.length, latex: tex } : null;
}

// ---------------------------------------------------------------------------

/**
 * `text` é a linha até o cursor (fórmulas e outros objetos aparecem como ￼).
 * Devolve a melhor sugestão — a que cobre mais texto — ou null.
 */
export function suggestMath(text: string): MathSuggestion | null {
  const spaced = /[  ]$/.test(text);
  const s = spaced ? text.slice(0, -1) : text;
  if (!s || /\s$/.test(s)) return null;

  const found: Candidate[] = [];
  for (const rule of [asymptoticRule, runRule]) {
    const c = rule(s);
    if (c) found.push(c);
  }
  if (spaced) {
    for (const rule of [naturalRule, wordRule]) {
      const c = rule(s);
      if (c) found.push(c);
    }
  }
  if (!found.length) return null;
  found.sort((a, b) => a.start - b.start);
  const best = found[0];
  return { start: best.start, end: best.end, latex: best.latex };
}
