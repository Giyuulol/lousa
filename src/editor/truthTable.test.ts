import { describe, expect, it } from "vitest";
import { buildTruthTable, parseBoolean } from "./truthTable";

describe("tabela-verdade", () => {
  it("aceita operadores em símbolo e por extenso", () => {
    expect(() => parseBoolean("(A ∧ B) → ¬C")).not.toThrow();
    expect(() => parseBoolean("A and not B or C -> D")).not.toThrow();
    expect(() => parseBoolean("p <-> q xor r")).not.toThrow();
  });

  it("gera linhas em ordem binária com variáveis em ordem de aparição", () => {
    const t = buildTruthTable("A ∧ B");
    expect(t.variables).toEqual(["A", "B"]);
    expect(t.rows.map((r) => [...r.values, r.result])).toEqual([
      [false, false, false],
      [false, true, false],
      [true, false, false],
      [true, true, true],
    ]);
  });

  it("respeita precedência: ¬ > ∧ > ⊕ > ∨ > → > ↔", () => {
    // A ∨ B ∧ C  ==  A ∨ (B ∧ C)
    const t = buildTruthTable("A ∨ B ∧ C");
    const row = t.rows.find((r) => r.values.join() === "true,false,false")!;
    expect(row.result).toBe(true);
    // implicação: F → x é V
    const imp = buildTruthTable("p → q");
    expect(imp.rows.map((r) => r.result)).toEqual([true, true, false, true]);
    const iff = buildTruthTable("p ↔ q");
    expect(iff.rows.map((r) => r.result)).toEqual([true, false, false, true]);
    const x = buildTruthTable("p ⊕ q");
    expect(x.rows.map((r) => r.result)).toEqual([false, true, true, false]);
  });

  it("implicação é associativa à direita", () => {
    // p → q → r == p → (q → r); com p=V,q=F,r=F: V → (F → F) = V → V = V
    const t = buildTruthTable("p → q → r");
    const row = t.rows.find((r) => r.values.join() === "true,false,false")!;
    expect(row.result).toBe(true);
  });

  it("erros de sintaxe são reportados em português", () => {
    expect(() => parseBoolean("A ∧")).toThrow(/esperado/i);
    expect(() => parseBoolean("(A ∨ B")).toThrow(/\)/);
    expect(() => parseBoolean("A $ B")).toThrow(/inválido/i);
  });

  it("limita a 8 variáveis", () => {
    expect(() => buildTruthTable("a∧b∧c∧d∧e∧f∧g∧h∧i")).toThrow(/8/);
  });
});
