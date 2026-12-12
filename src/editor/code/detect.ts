/**
 * Detecção automática da linguagem de um bloco de código, em três camadas:
 *  1. Heurísticas para linguagens da grade que modelos genéricos confundem (Portugol, VHDL, MIPS…);
 *  2. Modelo de ML do VS Code (@vscode/vscode-languagedetection), carregado sob demanda;
 *  3. highlight.js `highlightAuto` num subconjunto de linguagens, como último recurso.
 */

type Rule = [lang: string, test: (code: string) => boolean];

const count = (code: string, re: RegExp) => (code.match(re) ?? []).length;

const RULES: Rule[] = [
  ["portugol", (s) =>
    count(s, /\b(algoritmo|fimalgoritmo|inicio|escreval?|leia|fimse|fimpara|fimenquanto|entao|senao|faca|fimfuncao)\b/gi) >= 2 ||
    (/\bprograma\s*\{/.test(s) && /\bfuncao\s+inicio\s*\(/.test(s))],
  ["vhdl", (s) => /\blibrary\s+ieee\b/i.test(s) || /\bentity\s+\w+\s+is\b/i.test(s) || /\bstd_logic\b/i.test(s)],
  ["verilog", (s) => /\bmodule\s+\w+\s*[(#;]/.test(s) && /\bendmodule\b/.test(s)],
  ["php", (s) => /<\?php/.test(s)],
  ["latex", (s) => /\\(documentclass|usepackage|begin\{(document|itemize|enumerate|equation|align)\}|section\{)/.test(s)],
  ["haskell", (s) =>
    /^module\s+[A-Z][\w.]*(\s*\([^)]*\))?\s+where\b/m.test(s) ||
    (/^[a-z]\w*'?\s*::\s*[A-Z[(a-z]/m.test(s) && /->|=/.test(s) && !/[;{}]/.test(s))],
  ["erlang", (s) => /^-module\(/m.test(s)],
  ["elixir", (s) => /\bdefmodule\b/.test(s)],
  ["prolog", (s) => /:-/.test(s) && /\)\s*\.\s*$/m.test(s) && !/[{}]/.test(s) && !/^\s*#include/m.test(s)],
  ["sql", (s) =>
    /^\s*(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+(TABLE|VIEW|INDEX|DATABASE)|ALTER\s+TABLE|DROP\s+TABLE|WITH\s+\w+\s+AS)\b/im.test(s) &&
    /\b(FROM|WHERE|VALUES|SET|PRIMARY\s+KEY|JOIN|TABLE|AS)\b/i.test(s)],
  ["mipsasm", (s) =>
    /\$(t[0-9]|s[0-7]|a[0-3]|v[01]|zero|ra|sp|fp|gp|at)\b/.test(s) &&
    /\b(li|la|lw|sw|lb|sb|addi?u?|subu?|beq|bne|j|jal|jr|syscall|move|mult|div|mflo|mfhi|slt)\b/.test(s)],
  ["riscv", (s) =>
    /\b(ecall|ebreak|auipc|jalr)\b/.test(s) ||
    (/\b(addi|lw|sw|lui|beq|bne|blt|bge|jal)\b/.test(s) && /\b(x([12]?[0-9]|3[01])|a[0-7]|t[0-6]|s(1[01]|[0-9])|ra|sp|zero)\b/.test(s) && !/\$/.test(s))],
  ["x86asm", (s) =>
    /^\s*(section|segment)\s+\.(text|data|bss)\b/im.test(s) || /^\s*global\s+_?\w+/m.test(s) ||
    (/\b(mov|push|pop|lea|cmp|jmp|jne|je|call|ret|int|xor|inc|dec)\b/i.test(s) && /\b([re]?[abcd]x|[re]?[sb]p|[re]?[sd]i|[abcd][lh])\b/i.test(s))],
  ["armasm", (s) => /\b(ldr|str|bl|bx|svc|ldmia|stmdb)\b/i.test(s) && /\b(r1[0-5]|r[0-9]|lr|pc)\b/i.test(s)],
  ["rust", (s) => /\bfn\s+\w+\s*(<[^>]*>)?\s*\(/.test(s) && /\b(let(\s+mut)?\s+\w+|println!|impl\b|pub\s+fn|use\s+std::|->\s*\w+\s*\{|&mut\b|Vec<)/.test(s)],
  ["go", (s) => /^package\s+\w+\s*$/m.test(s) && /\bfunc\b/.test(s)],
  ["csharp", (s) => /\busing\s+System(\.\w+)*\s*;/.test(s) || /\bConsole\.Write(Line)?\s*\(/.test(s)],
  ["java", (s) =>
    /\b(public|private|protected)\s+(static\s+|final\s+|abstract\s+)*(class|interface|enum|void)\b/.test(s) ||
    /\bSystem\.out\.print(ln|f)?\s*\(/.test(s) || /^import\s+java\./m.test(s)],
  ["kotlin", (s) => /\bfun\s+\w+\s*\(/.test(s) && /\b(val|var)\s+\w+/.test(s)],
  ["cpp", (s) =>
    /#include\s*<(iostream|vector|string|algorithm|map|set|queue|stack|bits\/stdc\+\+\.h|unordered_map|memory)>/.test(s) ||
    /\bstd::/.test(s) || /\b(cout|cin)\s*(<<|>>)/.test(s) || /\busing\s+namespace\s+std\b/.test(s) || /\btemplate\s*</.test(s)],
  ["c", (s) =>
    /#include\s*<\w+\.h>/.test(s) || (/\bint\s+main\s*\(/.test(s) && /\b(printf|scanf|malloc)\s*\(/.test(s)) ||
    /\b(malloc|free|printf|scanf)\s*\(/.test(s) && /;\s*$/m.test(s) && /\b(int|char|void|struct)\b/.test(s)],
  ["python", (s) =>
    /^\s*(async\s+)?def\s+\w+\s*\(.*\)\s*(->\s*[^:]+)?:\s*$/m.test(s) ||
    /^\s*class\s+\w+(\(.*\))?:\s*$/m.test(s) ||
    (/^\s*(import\s+\w+|from\s+[\w.]+\s+import\b)/m.test(s) && !/;\s*$/m.test(s)) ||
    (/^\s*(if|for|while|elif|else)\b.*:\s*$/m.test(s) && /\bprint\s*\(/.test(s) && !/[{};]\s*$/m.test(s))],
  ["typescript", (s) => /\b(interface|type)\s+\w+\s*(=|\{)/.test(s) && /:\s*(string|number|boolean|void|any|unknown)\b/.test(s)],
  ["javascript", (s) =>
    /\bconsole\.log\s*\(/.test(s) || /\brequire\s*\(['"]/.test(s) ||
    (/\b(const|let|var)\s+\w+\s*=/.test(s) && /(=>|\bfunction\b|document\.|\bexport\s+(default\s+)?)/.test(s))],
  ["scheme", (s) => /^\s*\((define|let\*?|lambda)\b/m.test(s)],
  ["lisp", (s) => /^\s*\((defun|defvar|defparameter|setf)\b/m.test(s)],
  ["ocaml", (s) => /\blet\s+rec\b/.test(s) || (/\bmatch\b[\s\S]*\bwith\b/.test(s) && /^\s*\|/m.test(s) && /\blet\b/.test(s))],
  ["r", (s) => /<-/.test(s) && /\b(library\(|c\(|data\.frame|ggplot|function\s*\()/.test(s)],
  ["dockerfile", (s) => /^FROM\s+\S+/m.test(s) && /^(RUN|CMD|COPY|ENTRYPOINT|WORKDIR)\s/m.test(s)],
  ["makefile", (s) => /^[\w.%-]+\s*:[^=].*\n\t\S/m.test(s)],
  ["delphi", (s) => /^\s*program\s+\w+\s*;/im.test(s) || (/\bbegin\b/i.test(s) && /\bend\s*\./i.test(s))],
  ["lua", (s) => /\blocal\s+\w+\s*=/.test(s) && /\bfunction\b/.test(s) && /\bend\b/.test(s)],
  ["bash", (s) => /^#!.*\b(bash|sh|zsh)\b/.test(s) || (/^\s*(echo|cd|ls|sudo|apt(-get)?|brew|export|grep|chmod|mkdir)\b/m.test(s) && /(\$\w+|\$\{|\||&&|>\s*\S)/.test(s))],
  ["xml", (s) => /^\s*<(!doctype|html|\?xml|div|svg|body|head|span|p|ul)\b/i.test(s)],
  ["json", (s) => {
    const t = s.trim();
    if (!/^[{[]/.test(t)) return false;
    try { JSON.parse(t); return true; } catch { return false; }
  }],
];

/** Detecção rápida por regras. Retorna `null` quando não há evidência suficiente. */
export function heuristicDetect(code: string): string | null {
  const s = code.trim();
  if (s.length < 4) return null;
  for (const [lang, test] of RULES) {
    if (test(s)) return lang;
  }
  return null;
}

/** IDs do modelo do VS Code → IDs do highlight.js. */
const MODEL_TO_HLJS: Record<string, string> = {
  asm: "x86asm", bat: "powershell", c: "c", cs: "csharp", cpp: "cpp", clj: "clojure", cmake: "cmake", css: "css",
  dart: "dart", dockerfile: "dockerfile", ex: "elixir", erl: "erlang", f90: "fortran", go: "go", hs: "haskell",
  html: "xml", ini: "ini", java: "java", js: "javascript", json: "json", jl: "julia", kt: "kotlin", lisp: "lisp",
  lua: "lua", makefile: "makefile", md: "markdown", matlab: "matlab", ml: "ocaml", pas: "delphi", php: "php",
  pl: "perl", prolog: "prolog", ps1: "powershell", py: "python", r: "r", rb: "ruby", rs: "rust", scala: "scala",
  sh: "bash", sql: "sql", swift: "swift", tex: "latex", toml: "ini", ts: "typescript", v: "verilog", xml: "xml", yaml: "yaml",
};

type Model = { runModel(content: string): Promise<Array<{ languageId: string; confidence: number }>> };
let modelPromise: Promise<Model | null> | null = null;

async function loadModel(): Promise<Model | null> {
  try {
    const [{ ModelOperations }, modelUrl, weightsUrl] = await Promise.all([
      import("@vscode/vscode-languagedetection"),
      import("@vscode/vscode-languagedetection/model/model.json?url").then((m) => m.default as string),
      import("@vscode/vscode-languagedetection/model/group1-shard1of1.bin?url").then((m) => m.default as string),
    ]);
    return new ModelOperations({
      modelJsonLoaderFunc: async () => (await fetch(modelUrl)).json(),
      weightsLoaderFunc: async () => (await fetch(weightsUrl)).arrayBuffer(),
    });
  } catch (e) {
    console.warn("Modelo de detecção indisponível; usando apenas heurísticas.", e);
    return null;
  }
}

/** Detecção completa (assíncrona). `null` = texto simples. */
export async function detectLanguage(code: string): Promise<string | null> {
  const heuristic = heuristicDetect(code);
  if (heuristic) return heuristic;
  const s = code.trim();
  if (s.length < 24 || s.split("\n").filter((l) => l.trim()).length < 2) return null;

  modelPromise ??= loadModel();
  const model = await modelPromise;
  if (model) {
    try {
      const [top] = await model.runModel(s);
      if (top && top.confidence >= 0.25 && MODEL_TO_HLJS[top.languageId]) return MODEL_TO_HLJS[top.languageId];
    } catch {
      /* cai para o highlightAuto */
    }
  }
  const { lowlight, AUTO_SUBSET } = await import("./languages");
  const auto = lowlight.highlightAuto(s, { subset: AUTO_SUBSET });
  const lang = auto.data?.language;
  const relevance = (auto.data as { relevance?: number } | undefined)?.relevance ?? 0;
  return lang && relevance >= 6 ? lang : null;
}
