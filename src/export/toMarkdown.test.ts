import { describe, expect, it } from "vitest";
import type { JSONContent } from "@tiptap/core";
import { toMarkdown } from "./toMarkdown";

const doc = (...content: JSONContent[]): JSONContent => ({ type: "doc", content });
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const t = (text: string, marks?: JSONContent["marks"]): JSONContent => ({ type: "text", text, marks });

describe("exportação Markdown", () => {
  it("título e marcas de texto", () => {
    const { markdown } = toMarkdown(
      doc(p(t("Um "), t("AFD", [{ type: "bold" }]), t(" é "), t("determinístico", [{ type: "italic" }]), t(" e "), t("q0", [{ type: "code" }]))),
      "Autômatos",
    );
    expect(markdown).toBe("# Autômatos\n\nUm **AFD** é *determinístico* e `q0`\n");
  });

  it("fórmulas inline e em bloco", () => {
    const { markdown } = toMarkdown(
      doc(p(t("Seja "), { type: "inlineMath", attrs: { latex: "\\Sigma^*" } }, t(".")), { type: "blockMath", attrs: { latex: "\\sum_{i=1}^n i" } }),
      "M",
    );
    expect(markdown).toContain("Seja $\\Sigma^*$.");
    expect(markdown).toContain("$$\n\\sum_{i=1}^n i\n$$");
  });

  it("código usa a linguagem escolhida ou a detectada", () => {
    const { markdown } = toMarkdown(
      doc(
        { type: "codeBlock", attrs: { language: null, detected: "python" }, content: [t("print(1)")] },
        { type: "codeBlock", attrs: { language: "c", detected: "cpp" }, content: [t("int x;")] },
      ),
      "C",
    );
    expect(markdown).toContain("```python\nprint(1)\n```");
    expect(markdown).toContain("```c\nint x;\n```");
  });

  it("listas, tarefas e citações", () => {
    const li = (text: string): JSONContent => ({ type: "listItem", content: [p(t(text))] });
    const { markdown } = toMarkdown(
      doc(
        { type: "bulletList", content: [li("a"), li("b")] },
        { type: "orderedList", attrs: { start: 1 }, content: [li("um"), li("dois")] },
        { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [p(t("feito"))] }, { type: "taskItem", attrs: { checked: false }, content: [p(t("pendente"))] }] },
        { type: "blockquote", content: [p(t("citação"))] },
      ),
      "L",
    );
    expect(markdown).toContain("- a\n- b");
    expect(markdown).toContain("1. um\n2. dois");
    expect(markdown).toContain("- [x] feito\n- [ ] pendente");
    expect(markdown).toContain("> citação");
  });

  it("tabela no formato GFM", () => {
    const cell = (type: string, text: string): JSONContent => ({ type, content: [p(t(text))] });
    const { markdown } = toMarkdown(
      doc({
        type: "table",
        content: [
          { type: "tableRow", content: [cell("tableHeader", "A"), cell("tableHeader", "A ∧ B")] },
          { type: "tableRow", content: [cell("tableCell", "V"), cell("tableCell", "a|b")] },
        ],
      }),
      "T",
    );
    expect(markdown).toContain("| A | A ∧ B |\n| --- | --- |\n| V | a\\|b |");
  });

  it("desenhos viram anexos SVG com link para a pasta", () => {
    const { markdown, assets } = toMarkdown(
      doc({ type: "drawing", attrs: { scene: "{}", svg: "<svg>1</svg>" } }, { type: "drawing", attrs: { scene: "{}", svg: "<svg>2</svg>" } }),
      "D",
    );
    expect(assets).toEqual([
      { name: "desenho-1.svg", content: "<svg>1</svg>" },
      { name: "desenho-2.svg", content: "<svg>2</svg>" },
    ]);
    expect(markdown).toContain("![Desenho 1](__ASSETS__/desenho-1.svg)");
  });

  it("diagramas Mermaid ficam como código; Graphviz vira imagem + código dot", () => {
    const { markdown, assets } = toMarkdown(
      doc(
        { type: "diagram", attrs: { engine: "mermaid", code: "graph LR; A-->B", svg: "<svg/>" } },
        { type: "diagram", attrs: { engine: "graphviz", code: "digraph { a -> b }", svg: "<svg>g</svg>" } },
      ),
      "G",
    );
    expect(markdown).toContain("```mermaid\ngraph LR; A-->B\n```");
    expect(markdown).toContain("![Diagrama 1](__ASSETS__/diagrama-1.svg)");
    expect(markdown).toContain("```dot\ndigraph { a -> b }\n```");
    expect(assets.map((a) => a.name)).toEqual(["diagrama-1.svg"]);
  });

  it("caixas didáticas, links de página e imagens embutidas", () => {
    const { markdown, assets } = toMarkdown(
      doc(
        { type: "callout", attrs: { kind: "teorema" }, content: [p(t("Todo AFN tem um AFD equivalente."))] },
        p({ type: "pageLink", attrs: { id: "x", label: "Autômatos" } }),
        { type: "image", attrs: { src: "data:image/png;base64,iVBORw0K", alt: "fig" } },
      ),
      "C",
    );
    expect(markdown).toContain("> **Teorema.** Todo AFN tem um AFD equivalente.");
    expect(markdown).toContain("[[Autômatos]]");
    expect(markdown).toContain("![fig](__ASSETS__/imagem-1.png)");
    expect(assets).toContainEqual({ name: "imagem-1.png", content: "iVBORw0K", base64: true });
  });

  it("escapa caracteres especiais do Markdown no texto comum", () => {
    const { markdown } = toMarkdown(doc(p(t("a*b_c [x]"))), "E");
    expect(markdown).toContain("a\\*b\\_c \\[x\\]");
  });
});
