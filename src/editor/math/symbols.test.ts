import { describe, expect, it } from "vitest";
import { SYMBOL_CATEGORIES, searchSymbols } from "./symbols";

describe("paleta de símbolos", () => {
  it("encontra por nome em português sem acento", () => {
    expect(searchSymbols("pertence")[0].latex).toBe("\\in");
    expect(searchSymbols("juncao").map((s) => s.latex)).toContain("\\bowtie");
    expect(searchSymbols("PARA TODO")[0].latex).toBe("\\forall");
  });

  it("encontra pelo próprio comando LaTeX e pelo caractere", () => {
    expect(searchSymbols("\\delta").map((s) => s.latex)).toContain("\\delta");
    expect(searchSymbols("∪").map((s) => s.latex)).toContain("\\cup");
  });

  it("cobre as disciplinas da grade", () => {
    const ids = SYMBOL_CATEGORIES.map((c) => c.id);
    for (const id of [
      "logica", "conjuntos", "calculo", "algebra-linear", "probabilidade", "linguagens-formais",
      "complexidade", "algebra-relacional", "logica-digital", "grafos", "numeros", "grego", "setas", "estruturas",
    ]) {
      expect(ids).toContain(id);
    }
    const total = SYMBOL_CATEGORIES.reduce((n, c) => n + c.symbols.length, 0);
    expect(total).toBeGreaterThan(300);
  });

  it("toda entrada tem latex e rótulo", () => {
    for (const c of SYMBOL_CATEGORIES) for (const s of c.symbols) {
      expect(s.latex.length).toBeGreaterThan(0);
      expect(s.label.length).toBeGreaterThan(0);
    }
  });

  it("consulta vazia não retorna nada", () => {
    expect(searchSymbols("  ")).toEqual([]);
  });
});
