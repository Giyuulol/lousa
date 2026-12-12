import { describe, expect, it } from "vitest";
import { heuristicDetect } from "./detect";

const cases: Array<[string, string]> = [
  ["python", "def soma(a, b):\n    return a + b\n\nprint(soma(1, 2))"],
  ["c", "#include <stdio.h>\n\nint main(void) {\n    printf(\"oi\\n\");\n    return 0;\n}"],
  ["cpp", "#include <iostream>\nusing namespace std;\nint main() {\n  cout << \"oi\" << endl;\n}"],
  ["java", "public class Main {\n  public static void main(String[] args) {\n    System.out.println(\"oi\");\n  }\n}"],
  ["haskell", "module Main where\n\nfatorial :: Integer -> Integer\nfatorial 0 = 1\nfatorial n = n * fatorial (n - 1)"],
  ["prolog", "pai(joao, maria).\navo(X, Z) :- pai(X, Y), pai(Y, Z)."],
  ["sql", "SELECT nome, idade\nFROM aluno\nWHERE idade > 18\nORDER BY nome;"],
  ["vhdl", "library ieee;\nuse ieee.std_logic_1164.all;\nentity porta_and is\n  port (a, b : in std_logic; y : out std_logic);\nend porta_and;"],
  ["verilog", "module somador(input a, input b, output s);\n  assign s = a ^ b;\nendmodule"],
  ["mipsasm", "main:\n    li $t0, 5\n    addi $t1, $t0, 3\n    syscall"],
  ["portugol", "algoritmo \"media\"\nvar\n  n1, n2: real\ninicio\n  leia(n1, n2)\n  escreval((n1 + n2) / 2)\nfimalgoritmo"],
  ["rust", "fn main() {\n    let x: i32 = 5;\n    println!(\"{}\", x);\n}"],
  ["go", "package main\n\nimport \"fmt\"\n\nfunc main() {\n\tfmt.Println(\"oi\")\n}"],
  ["x86asm", "section .text\nglobal _start\n_start:\n    mov eax, 1\n    int 0x80"],
];

describe("detecção heurística de linguagem", () => {
  for (const [lang, code] of cases) {
    it(`reconhece ${lang}`, () => {
      expect(heuristicDetect(code)).toBe(lang);
    });
  }

  it("bloco vazio ou curto demais fica sem linguagem", () => {
    expect(heuristicDetect("")).toBeNull();
    expect(heuristicDetect("   \n  ")).toBeNull();
  });
});
