/**
 * Gerador de tabela-verdade para expressões booleanas.
 * Precedência (maior → menor): ¬  ∧  ⊕  ∨  →  ↔   (→ e ↔ associativos à direita).
 */

type Expr =
  | { k: "var"; name: string }
  | { k: "const"; value: boolean }
  | { k: "not"; e: Expr }
  | { k: "bin"; op: BinOp; a: Expr; b: Expr };

type BinOp = "and" | "or" | "xor" | "imp" | "iff";
type Tok = { t: "var"; v: string } | { t: "const"; v: boolean } | { t: "op"; v: BinOp | "not" } | { t: "(" } | { t: ")" };

const WORD_OPS: Record<string, Tok> = {
  and: { t: "op", v: "and" },
  or: { t: "op", v: "or" }, ou: { t: "op", v: "or" },
  not: { t: "op", v: "not" }, nao: { t: "op", v: "not" }, "não": { t: "op", v: "not" },
  xor: { t: "op", v: "xor" }, implies: { t: "op", v: "imp" }, iff: { t: "op", v: "iff" },
  true: { t: "const", v: true }, false: { t: "const", v: false },
};

const SYMBOL_OPS: Array<[string, Tok]> = [
  ["<->", { t: "op", v: "iff" }], ["<=>", { t: "op", v: "iff" }], ["->", { t: "op", v: "imp" }], ["=>", { t: "op", v: "imp" }],
  ["↔", { t: "op", v: "iff" }], ["⇔", { t: "op", v: "iff" }], ["≡", { t: "op", v: "iff" }],
  ["→", { t: "op", v: "imp" }], ["⇒", { t: "op", v: "imp" }],
  ["∧", { t: "op", v: "and" }], ["&&", { t: "op", v: "and" }], ["&", { t: "op", v: "and" }], ["·", { t: "op", v: "and" }], ["*", { t: "op", v: "and" }],
  ["∨", { t: "op", v: "or" }], ["||", { t: "op", v: "or" }], ["|", { t: "op", v: "or" }], ["+", { t: "op", v: "or" }],
  ["⊕", { t: "op", v: "xor" }], ["^", { t: "op", v: "xor" }],
  ["¬", { t: "op", v: "not" }], ["~", { t: "op", v: "not" }], ["!", { t: "op", v: "not" }],
  ["(", { t: "(" }], [")", { t: ")" }], ["1", { t: "const", v: true }], ["0", { t: "const", v: false }],
  ["⊤", { t: "const", v: true }], ["⊥", { t: "const", v: false }],
];

function tokenize(src: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  outer: while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    for (const [sym, tok] of SYMBOL_OPS) {
      if (src.startsWith(sym, i)) { toks.push(tok); i += sym.length; continue outer; }
    }
    const m = /^[\p{L}_][\p{L}\p{N}_']*/u.exec(src.slice(i));
    if (m) {
      const word = m[0];
      toks.push(WORD_OPS[word] ?? WORD_OPS[word.toLowerCase()] ?? { t: "var", v: word });
      i += word.length;
      continue;
    }
    throw new Error(`Caractere inválido "${ch}" na posição ${i + 1}.`);
  }
  return toks;
}

const LEVELS: BinOp[][] = [["iff"], ["imp"], ["or"], ["xor"], ["and"]];
const RIGHT_ASSOC = new Set<BinOp>(["imp", "iff"]);

export function parseBoolean(src: string): Expr {
  const toks = tokenize(src);
  let pos = 0;
  const peek = () => toks[pos];

  const parseLevel = (level: number): Expr => {
    if (level === LEVELS.length) return parseUnary();
    let left = parseLevel(level + 1);
    for (;;) {
      const t = peek();
      if (!t || t.t !== "op" || t.v === "not" || !LEVELS[level].includes(t.v)) return left;
      pos++;
      const op = t.v;
      const right = RIGHT_ASSOC.has(op) ? parseLevel(level) : parseLevel(level + 1);
      left = { k: "bin", op, a: left, b: right };
      if (RIGHT_ASSOC.has(op)) return left;
    }
  };

  const parseUnary = (): Expr => {
    const t = peek();
    if (!t) throw new Error("Expressão incompleta: esperado uma variável ou \"(\" no final.");
    if (t.t === "op" && t.v === "not") { pos++; return { k: "not", e: parseUnary() }; }
    if (t.t === "var") { pos++; return { k: "var", name: t.v }; }
    if (t.t === "const") { pos++; return { k: "const", value: t.v }; }
    if (t.t === "(") {
      pos++;
      const e = parseLevel(0);
      if (peek()?.t !== ")") throw new Error("Falta fechar o parêntese \")\".");
      pos++;
      return e;
    }
    throw new Error(`Esperado uma variável, mas encontrei "${t.t === ")" ? ")" : t.t === "op" ? t.v : "?"}".`);
  };

  if (!toks.length) throw new Error("Digite uma expressão: esperado ao menos uma variável.");
  const e = parseLevel(0);
  if (pos < toks.length) throw new Error("Sobrou parte da expressão sem operador; esperado ∧, ∨, →…");
  return e;
}

function evaluate(e: Expr, env: Map<string, boolean>): boolean {
  switch (e.k) {
    case "var": return env.get(e.name)!;
    case "const": return e.value;
    case "not": return !evaluate(e.e, env);
    case "bin": {
      const a = evaluate(e.a, env);
      const b = evaluate(e.b, env);
      switch (e.op) {
        case "and": return a && b;
        case "or": return a || b;
        case "xor": return a !== b;
        case "imp": return !a || b;
        case "iff": return a === b;
      }
    }
  }
}

function collectVars(e: Expr, out: string[]) {
  if (e.k === "var") { if (!out.includes(e.name)) out.push(e.name); }
  else if (e.k === "not") collectVars(e.e, out);
  else if (e.k === "bin") { collectVars(e.a, out); collectVars(e.b, out); }
}

export interface TruthTable {
  variables: string[];
  rows: Array<{ values: boolean[]; result: boolean }>;
}

export const MAX_VARIABLES = 8;

export function buildTruthTable(src: string): TruthTable {
  const expr = parseBoolean(src);
  const variables: string[] = [];
  collectVars(expr, variables);
  if (variables.length > MAX_VARIABLES) throw new Error(`Máximo de ${MAX_VARIABLES} variáveis (${2 ** MAX_VARIABLES} linhas).`);
  const n = variables.length;
  const rows: TruthTable["rows"] = [];
  for (let mask = 0; mask < 2 ** n; mask++) {
    const values = variables.map((_, i) => ((mask >> (n - 1 - i)) & 1) === 1);
    const env = new Map(variables.map((v, i) => [v, values[i]]));
    rows.push({ values, result: evaluate(expr, env) });
  }
  return { variables, rows };
}

/** Versão "bonita" da expressão (operadores em símbolos) para o cabeçalho. */
export function prettyExpression(src: string): string {
  return tokenize(src)
    .map((t) => {
      if (t.t === "var") return t.v;
      if (t.t === "const") return t.v ? "⊤" : "⊥";
      if (t.t === "(" || t.t === ")") return t.t;
      return { and: " ∧ ", or: " ∨ ", xor: " ⊕ ", imp: " → ", iff: " ↔ ", not: "¬" }[t.v];
    })
    .join("")
    .replace(/\( /g, "(")
    .replace(/ \)/g, ")");
}
