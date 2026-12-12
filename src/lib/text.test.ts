import { describe, expect, it } from "vitest";
import { safeFileName } from "./text";

describe("safeFileName", () => {
  it("troca caracteres proibidos por espaço", () => {
    expect(safeFileName('Aula 3: P vs NP? <"sim">')).toBe("Aula 3 P vs NP sim");
  });
  it("remove pontos e espaços no fim (o Windows não aceita)", () => {
    expect(safeFileName("Resumo...")).toBe("Resumo");
    expect(safeFileName("Grafos. ")).toBe("Grafos");
  });
  it("evita nomes reservados do Windows", () => {
    expect(safeFileName("CON")).toBe("CON_");
    expect(safeFileName("com1")).toBe("com1_");
    expect(safeFileName("Console")).toBe("Console");
  });
  it("usa o nome padrão quando sobra nada", () => {
    expect(safeFileName("???")).toBe("Nota");
    expect(safeFileName("...")).toBe("Nota");
  });
});
