import { createLowlight } from "lowlight";
import type { LanguageFn } from "highlight.js";

import armasm from "highlight.js/lib/languages/armasm";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import clojure from "highlight.js/lib/languages/clojure";
import cmake from "highlight.js/lib/languages/cmake";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import css from "highlight.js/lib/languages/css";
import dart from "highlight.js/lib/languages/dart";
import delphi from "highlight.js/lib/languages/delphi";
import diff from "highlight.js/lib/languages/diff";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import elixir from "highlight.js/lib/languages/elixir";
import erlang from "highlight.js/lib/languages/erlang";
import fortran from "highlight.js/lib/languages/fortran";
import go from "highlight.js/lib/languages/go";
import graphql from "highlight.js/lib/languages/graphql";
import haskell from "highlight.js/lib/languages/haskell";
import ini from "highlight.js/lib/languages/ini";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import julia from "highlight.js/lib/languages/julia";
import kotlin from "highlight.js/lib/languages/kotlin";
import latex from "highlight.js/lib/languages/latex";
import lisp from "highlight.js/lib/languages/lisp";
import llvm from "highlight.js/lib/languages/llvm";
import lua from "highlight.js/lib/languages/lua";
import makefile from "highlight.js/lib/languages/makefile";
import markdown from "highlight.js/lib/languages/markdown";
import matlab from "highlight.js/lib/languages/matlab";
import mipsasm from "highlight.js/lib/languages/mipsasm";
import ocaml from "highlight.js/lib/languages/ocaml";
import perl from "highlight.js/lib/languages/perl";
import php from "highlight.js/lib/languages/php";
import plaintext from "highlight.js/lib/languages/plaintext";
import powershell from "highlight.js/lib/languages/powershell";
import prolog from "highlight.js/lib/languages/prolog";
import python from "highlight.js/lib/languages/python";
import r from "highlight.js/lib/languages/r";
import ruby from "highlight.js/lib/languages/ruby";
import rust from "highlight.js/lib/languages/rust";
import scala from "highlight.js/lib/languages/scala";
import scheme from "highlight.js/lib/languages/scheme";
import sql from "highlight.js/lib/languages/sql";
import swift from "highlight.js/lib/languages/swift";
import typescript from "highlight.js/lib/languages/typescript";
import verilog from "highlight.js/lib/languages/verilog";
import vhdl from "highlight.js/lib/languages/vhdl";
import wasm from "highlight.js/lib/languages/wasm";
import x86asm from "highlight.js/lib/languages/x86asm";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";
import portugol from "./portugol";

export interface CodeLanguage {
  id: string;
  label: string;
  grammar: LanguageFn;
  /** Extensão usada ao exportar (cercas do Markdown usam o id). */
  group: "Disciplinas da grade" | "Web e scripts" | "Outras";
}

export const LANGUAGES: CodeLanguage[] = [
  { id: "c", label: "C", grammar: c, group: "Disciplinas da grade" },
  { id: "cpp", label: "C++", grammar: cpp, group: "Disciplinas da grade" },
  { id: "java", label: "Java", grammar: java, group: "Disciplinas da grade" },
  { id: "python", label: "Python", grammar: python, group: "Disciplinas da grade" },
  { id: "portugol", label: "Portugol / VisuAlg", grammar: portugol as unknown as LanguageFn, group: "Disciplinas da grade" },
  { id: "haskell", label: "Haskell", grammar: haskell, group: "Disciplinas da grade" },
  { id: "prolog", label: "Prolog", grammar: prolog, group: "Disciplinas da grade" },
  { id: "sql", label: "SQL", grammar: sql, group: "Disciplinas da grade" },
  { id: "mipsasm", label: "Assembly MIPS", grammar: mipsasm, group: "Disciplinas da grade" },
  { id: "riscv", label: "Assembly RISC-V", grammar: mipsasm, group: "Disciplinas da grade" },
  { id: "x86asm", label: "Assembly x86", grammar: x86asm, group: "Disciplinas da grade" },
  { id: "armasm", label: "Assembly ARM", grammar: armasm, group: "Disciplinas da grade" },
  { id: "vhdl", label: "VHDL", grammar: vhdl, group: "Disciplinas da grade" },
  { id: "verilog", label: "Verilog", grammar: verilog, group: "Disciplinas da grade" },
  { id: "ocaml", label: "OCaml", grammar: ocaml, group: "Disciplinas da grade" },
  { id: "scheme", label: "Scheme / Racket", grammar: scheme, group: "Disciplinas da grade" },
  { id: "lisp", label: "Common Lisp", grammar: lisp, group: "Disciplinas da grade" },
  { id: "matlab", label: "MATLAB / Octave", grammar: matlab, group: "Disciplinas da grade" },
  { id: "r", label: "R", grammar: r, group: "Disciplinas da grade" },
  { id: "julia", label: "Julia", grammar: julia, group: "Disciplinas da grade" },
  { id: "delphi", label: "Pascal", grammar: delphi, group: "Disciplinas da grade" },
  { id: "fortran", label: "Fortran", grammar: fortran, group: "Disciplinas da grade" },
  { id: "latex", label: "LaTeX", grammar: latex, group: "Disciplinas da grade" },
  { id: "llvm", label: "LLVM IR", grammar: llvm, group: "Disciplinas da grade" },
  { id: "javascript", label: "JavaScript", grammar: javascript, group: "Web e scripts" },
  { id: "typescript", label: "TypeScript", grammar: typescript, group: "Web e scripts" },
  { id: "xml", label: "HTML / XML", grammar: xml, group: "Web e scripts" },
  { id: "css", label: "CSS", grammar: css, group: "Web e scripts" },
  { id: "json", label: "JSON", grammar: json, group: "Web e scripts" },
  { id: "yaml", label: "YAML", grammar: yaml, group: "Web e scripts" },
  { id: "bash", label: "Bash / Shell", grammar: bash, group: "Web e scripts" },
  { id: "powershell", label: "PowerShell", grammar: powershell, group: "Web e scripts" },
  { id: "php", label: "PHP", grammar: php, group: "Web e scripts" },
  { id: "ruby", label: "Ruby", grammar: ruby, group: "Web e scripts" },
  { id: "perl", label: "Perl", grammar: perl, group: "Web e scripts" },
  { id: "lua", label: "Lua", grammar: lua, group: "Web e scripts" },
  { id: "graphql", label: "GraphQL", grammar: graphql, group: "Web e scripts" },
  { id: "markdown", label: "Markdown", grammar: markdown, group: "Web e scripts" },
  { id: "rust", label: "Rust", grammar: rust, group: "Outras" },
  { id: "go", label: "Go", grammar: go, group: "Outras" },
  { id: "kotlin", label: "Kotlin", grammar: kotlin, group: "Outras" },
  { id: "csharp", label: "C#", grammar: csharp, group: "Outras" },
  { id: "swift", label: "Swift", grammar: swift, group: "Outras" },
  { id: "dart", label: "Dart", grammar: dart, group: "Outras" },
  { id: "scala", label: "Scala", grammar: scala, group: "Outras" },
  { id: "clojure", label: "Clojure", grammar: clojure, group: "Outras" },
  { id: "elixir", label: "Elixir", grammar: elixir, group: "Outras" },
  { id: "erlang", label: "Erlang", grammar: erlang, group: "Outras" },
  { id: "makefile", label: "Makefile", grammar: makefile, group: "Outras" },
  { id: "cmake", label: "CMake", grammar: cmake, group: "Outras" },
  { id: "dockerfile", label: "Dockerfile", grammar: dockerfile, group: "Outras" },
  { id: "ini", label: "INI / TOML", grammar: ini, group: "Outras" },
  { id: "wasm", label: "WebAssembly", grammar: wasm, group: "Outras" },
  { id: "diff", label: "Diff", grammar: diff, group: "Outras" },
  { id: "plaintext", label: "Texto simples", grammar: plaintext, group: "Outras" },
];

export const lowlight = createLowlight();
for (const l of LANGUAGES) lowlight.register(l.id, l.grammar);

const LABELS = new Map(LANGUAGES.map((l) => [l.id, l.label]));
export const languageLabel = (id: string | null | undefined): string => (id ? LABELS.get(id) ?? id : "Texto simples");
export const isKnownLanguage = (id: string | null | undefined): id is string => !!id && LABELS.has(id);

/** Subconjunto usado no último recurso (highlightAuto) para reduzir falsos positivos. */
export const AUTO_SUBSET = [
  "c", "cpp", "java", "python", "haskell", "prolog", "sql", "javascript", "typescript", "bash", "rust", "go",
  "xml", "css", "json", "yaml", "latex", "x86asm", "mipsasm", "vhdl", "verilog", "ocaml", "scheme", "kotlin", "csharp", "r", "matlab",
];
