import { describe, expect, it } from "vitest";
import { suggestMath } from "./detect";

/** Atalho: devolve só o LaTeX sugerido (ou null). */
const latex = (text: string) => suggestMath(text)?.latex ?? null;
/** Trecho do texto que seria trocado pela fórmula. */
const span = (text: string) => {
  const s = suggestMath(text);
  return s ? text.slice(s.start, s.end) : null;
};

describe("potências e índices escritos com símbolos", () => {
  it("3^n vira potência", () => {
    expect(latex("o custo é 3^n")).toBe("3^{n}");
    expect(span("o custo é 3^n")).toBe("3^n");
  });
  it("aceita um espaço depois da expressão", () => {
    expect(latex("o custo é 3^n ")).toBe("3^{n}");
    expect(span("o custo é 3^n ")).toBe("3^n");
  });
  it("junta expressões seguidas, como em linguagens formais", () => {
    expect(latex("L = a^n b^n c^n")).toBe("L = a^{n} b^{n} c^{n}");
    expect(latex("a^nb^nc^n")).toBe("a^{n}b^{n}c^{n}");
  });
  it("expoente com parênteses, chaves, negativo e vários dígitos", () => {
    expect(latex("2^(n+1)")).toBe("2^{n+1}");
    expect(latex("2^{n-1}")).toBe("2^{n-1}");
    expect(latex("10^-3")).toBe("10^{-3}");
    expect(latex("2^10")).toBe("2^{10}");
  });
  it("** do Python também é potência", () => {
    expect(latex("3**n")).toBe("3^{n}");
  });
  it("índices com _", () => {
    expect(latex("x_1")).toBe("x_{1}");
    expect(latex("T_max")).toBe("T_{max}");
    expect(latex("a_{n-1}")).toBe("a_{n-1}");
  });
  it("comparações com <= e >=", () => {
    expect(latex("para n <= 2^k")).toBe("n \\le 2^{k}");
    expect(latex("n >= 0 ")).toBe("n \\ge 0");
    expect(latex("p => q")).toBe("p \\Rightarrow q");
    expect(latex("x != y")).toBe("x \\ne y");
  });
  it("funções e recorrências entram inteiras", () => {
    expect(latex("f(x) = x^2")).toBe("f(x) = x^{2}");
    expect(latex("T(n) = 2T(n/2) + n^2")).toBe("T(n) = 2T(n/2) + n^{2}");
  });
  it("ponto final e parêntese de fora ficam fora da fórmula", () => {
    expect(span("custa 2^n.")).toBe("2^n");
    expect(span("(veja 2^n)")).toBe("2^n");
  });
  it("estrela de Kleene em expressões regulares", () => {
    expect(latex("a*b, a(ba)*")).toBe("a(ba)^{*}");
    expect(latex("(a|b)*")).toBe("(a|b)^{*}");
  });
});

describe("notação assintótica", () => {
  it("O(n2) e O(n^2) viram n ao quadrado", () => {
    expect(latex("busca em O(n2)")).toBe("O(n^{2})");
    expect(latex("O(n^2)")).toBe("O(n^{2})");
  });
  it("logaritmos", () => {
    expect(latex("O(n log n)")).toBe("O(n \\log n)");
    expect(latex("O(nlogn)")).toBe("O(n \\log n)");
    expect(latex("O(log2 n)")).toBe("O(\\log_{2} n)");
  });
  it("Theta e Omega", () => {
    expect(latex("Theta(n)")).toBe("\\Theta(n)");
    expect(latex("Ω(1)")).toBe("\\Omega(1)");
  });
});

describe("escrito por extenso, em português", () => {
  it("elevado a", () => {
    expect(latex("3 elevado a n ")).toBe("3^{n}");
    expect(latex("2 elevado à n+1 ")).toBe("2^{n+1}");
    expect(span("vale 3 elevado a n ")).toBe("3 elevado a n");
  });
  it("ao quadrado e ao cubo", () => {
    expect(latex("x ao quadrado ")).toBe("x^{2}");
    expect(latex("(a+b) ao cubo ")).toBe("(a+b)^{3}");
  });
  it("raízes", () => {
    expect(latex("raiz de 2 ")).toBe("\\sqrt{2}");
    expect(latex("raiz quadrada de n ")).toBe("\\sqrt{n}");
    expect(latex("raiz cúbica de x ")).toBe("\\sqrt[3]{x}");
  });
  it("frações e logaritmo com base", () => {
    expect(latex("n sobre 2 ")).toBe("\\frac{n}{2}");
    expect(latex("log na base 2 de n ")).toBe("\\log_{2} n");
    expect(latex("log de n na base 2 ")).toBe("\\log_{2} n");
  });
  it("letras gregas pelo nome", () => {
    expect(latex("cálculo lambda ")).toBe("\\lambda");
    expect(latex("transição épsilon ")).toBe("\\varepsilon");
    expect(latex("alfabeto Sigma ")).toBe("\\Sigma");
  });
  it("estados de autômato", () => {
    expect(latex("estado inicial q0 ")).toBe("q_{0}");
  });
  it("palavras e nomes esperam o espaço para não piscar enquanto você digita", () => {
    expect(latex("cálculo lambda")).toBeNull();
    expect(latex("3 elevado a n")).toBeNull();
  });
});

describe("não sugere nada em texto comum", () => {
  it.each([
    "Autômato com pilha",
    "a linguagem é regular ",
    "x = 2",
    "versão 2.0 ",
    "veja a seção 3 ",
    "falar sobre isso ",
    "minha_variavel_global",
    "nota*",
    "o alfabeto ",
    "a e b ",
    "12/12/2026",
    "R$ 10",
    "n <=",
    "capítulo 2 ",
    "C++ ",
    "e-mail ",
    "pré-requisito ",
    "a) primeira",
    "inserção2^n",
    "x^",
    "",
    "   ",
  ])("%s", (text) => {
    expect(suggestMath(text)).toBeNull();
  });
  it("não atravessa fórmulas já inseridas (marcador \\uFFFC)", () => {
    expect(latex("￼^n")).toBeNull();
  });
});
