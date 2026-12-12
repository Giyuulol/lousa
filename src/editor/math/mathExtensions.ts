import { Extension, InputRule } from "@tiptap/core";
import Mathematics from "@tiptap/extension-mathematics";
import { useEditorUi } from "../editorUi";

export const KATEX_OPTIONS = { throwOnError: false, strict: false as const, trust: false };

/** Fórmulas com KaTeX; clique abre o editor de fórmulas. */
export const MathNodes = Mathematics.configure({
  katexOptions: KATEX_OPTIONS,
  inlineOptions: {
    onClick: (node, pos) => useEditorUi.getState().openMath({ kind: "inline", pos, latex: node.attrs.latex ?? "" }),
  },
  blockOptions: {
    onClick: (node, pos) => useEditorUi.getState().openMath({ kind: "block", pos, latex: node.attrs.latex ?? "" }),
  },
});

/**
 * `$x^2$` vira fórmula na linha (sem confundir com preços: "R$ 10" não dispara);
 * `$$` + espaço no início de uma linha abre um bloco de fórmula.
 * ⌘M / ⌘⇧M inserem fórmula na linha / em bloco.
 */
export const MathShortcuts = Extension.create({
  name: "mathShortcuts",

  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|[^\w$\\])(\$([^\s$](?:[^$]*[^\s$\\])?)\$)$/,
        handler: ({ state, range, match }) => {
          const full = match[0];
          const formula = match[1];
          const latex = match[2];
          const start = range.from + full.lastIndexOf(formula);
          state.tr.replaceWith(start, range.to, state.schema.nodes.inlineMath.create({ latex }));
        },
      }),
      new InputRule({
        find: /^\$\$\s$/,
        handler: ({ state, range }) => {
          const $from = state.doc.resolve(range.from);
          const node = state.schema.nodes.blockMath.create({ latex: "" });
          const from = $from.before();
          state.tr.replaceWith(from, $from.after(), node);
          setTimeout(() => useEditorUi.getState().openMath({ kind: "block", pos: from, latex: "" }), 0);
        },
      }),
    ];
  },

  addKeyboardShortcuts() {
    const open = (kind: "inline" | "block") => () => {
      const { from, to, empty } = this.editor.state.selection;
      const selected = empty ? "" : this.editor.state.doc.textBetween(from, to, " ");
      useEditorUi.getState().openMath({ kind, pos: null, latex: selected });
      return true;
    };
    return { "Mod-m": open("inline"), "Mod-Shift-m": open("block") };
  },
});
