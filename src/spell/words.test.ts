import { describe, expect, it } from "vitest";
import { accentFix, findWords, matchCase, shouldCheck, stripAccents, vowelVariants } from "./words";

describe("quais palavras o corretor confere", () => {
  it("palavras comuns, com ou sem acento", () => {
    expect(shouldCheck("autômato")).toBe(true);
    expect(shouldCheck("Nao")).toBe(true);
    expect(shouldCheck("pré-requisito")).toBe(true);
  });
  it("pula siglas, código, letras soltas e outros alfabetos", () => {
    expect(shouldCheck("SQL")).toBe(false);
    expect(shouldCheck("CPU")).toBe(false);
    expect(shouldCheck("JavaScript")).toBe(false);
    expect(shouldCheck("iPhone")).toBe(false);
    expect(shouldCheck("a")).toBe(false);
    expect(shouldCheck("λ")).toBe(false);
    expect(shouldCheck("αβγ")).toBe(false);
  });
  it("pula cadeias de linguagens formais sobre {a, b, c}", () => {
    expect(shouldCheck("bab")).toBe(false);
    expect(shouldCheck("aabb")).toBe(false);
    expect(shouldCheck("abcba")).toBe(false);
    expect(shouldCheck("cabo")).toBe(true);
    expect(shouldCheck("baba")).toBe(false);
  });
});

describe("como o texto é dividido em palavras", () => {
  it("mantém hífen e apóstrofo dentro da palavra", () => {
    expect(findWords("Fazê-lo é pré-requisito d'água.").map((w) => w.word)).toEqual(["Fazê-lo", "é", "pré-requisito", "d'água"]);
  });
  it("informa onde cada palavra começa", () => {
    expect(findWords("ola  mundo")).toEqual([
      { word: "ola", index: 0 },
      { word: "mundo", index: 5 },
    ]);
  });
  it("pula identificadores com números ou sublinhado (n2, var_1, 3x)", () => {
    expect(findWords("O(n2) custa 3x em var_total")).toEqual([
      { word: "O", index: 0 },
      { word: "custa", index: 6 },
      { word: "em", index: 15 },
    ]);
  });
});

describe("correção automática de acento", () => {
  it("só quando a primeira sugestão é a mesma palavra com acento", () => {
    expect(accentFix("nao", ["não", "ano", "na"])).toBe("não");
    expect(accentFix("tambem", ["também", "sambem"])).toBe("também");
    expect(accentFix("area", ["área", "areá"])).toBe("área");
  });
  it("respeita maiúsculas", () => {
    expect(accentFix("Nao", ["não"])).toBe("Não");
    expect(accentFix("NAO", ["não"])).toBe("NÃO");
  });
  it("pula a forma que só muda maiúscula (SO para so)", () => {
    expect(accentFix("so", ["SO", "só", "sô"])).toBe("só");
  });
  it("não troca por outra palavra parecida", () => {
    expect(accentFix("simbulos", ["jimbulos", "simbólogos"])).toBeNull();
    expect(accentFix("array", ["arra", "arraí"])).toBeNull();
    expect(accentFix("abc", [])).toBeNull();
  });
});

describe("utilidades", () => {
  it("tira acentos", () => {
    expect(stripAccents("ação ÚNICA")).toBe("acao UNICA");
  });
  it("copia a caixa da palavra original", () => {
    expect(matchCase("Codigo", "código")).toBe("Código");
    expect(matchCase("CODIGO", "código")).toBe("CÓDIGO");
    expect(matchCase("codigo", "código")).toBe("código");
  });
});

describe("variantes de vogais e acentos (complementam o dicionário)", () => {
  const dict = new Set(["símbolos", "não", "nau", "só", "sô", "área", "areá", "ação", "função"]);
  const valid = (w: string) => dict.has(w);
  it("acha a palavra com até duas vogais trocadas", () => {
    expect(vowelVariants("simbulos", valid)).toEqual(["símbolos"]);
  });
  it("põe primeiro as que só mudam o acento", () => {
    expect(vowelVariants("nao", valid)).toEqual(["não", "nau"]);
    expect(vowelVariants("area", valid)[0]).toBe("área");
    expect(vowelVariants("so", valid)).toEqual(["só", "sô"]);
  });
  it("também troca c por ç", () => {
    expect(vowelVariants("acao", valid)).toEqual(["ação"]);
    expect(vowelVariants("funcao", valid)).toEqual(["função"]);
  });
  it("não tenta palavras compridas demais", () => {
    expect(vowelVariants("a".repeat(30), () => true)).toEqual([]);
  });
});
