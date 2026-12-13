import { describe, expect, it } from "vitest";
import { clampTableSize, parseTableSize, TABLE_LIMITS } from "./tableSize";
import { filterSlashItems } from "../slash/slashItems";

describe("tamanho de tabela digitado no menu /", () => {
  it("lê linhas × colunas em vários formatos", () => {
    expect(parseTableSize("4x3")).toEqual({ rows: 4, cols: 3 });
    expect(parseTableSize("tabela10x6")).toEqual({ rows: 10, cols: 6 });
    expect(parseTableSize("5×2")).toEqual({ rows: 5, cols: 2 });
    expect(parseTableSize("2*8")).toEqual({ rows: 2, cols: 8 });
  });
  it("ignora o que não é tamanho", () => {
    expect(parseTableSize("tabela")).toBeNull();
    expect(parseTableSize("x3")).toBeNull();
    expect(parseTableSize("0x3")).toBeNull();
    expect(parseTableSize("")).toBeNull();
  });
  it("respeita os limites de criação", () => {
    expect(clampTableSize({ rows: 9999, cols: 0 })).toEqual({ rows: TABLE_LIMITS.rows, cols: 1 });
    expect(parseTableSize("500x99")).toEqual({ rows: TABLE_LIMITS.rows, cols: TABLE_LIMITS.cols });
  });
  it("o menu / oferece a tabela no tamanho digitado em primeiro lugar", () => {
    const [first] = filterSlashItems("6x4");
    expect(first.title).toBe("Tabela 6 × 4");
    expect(first.description).toBe("6 linhas e 4 colunas");
  });
});
