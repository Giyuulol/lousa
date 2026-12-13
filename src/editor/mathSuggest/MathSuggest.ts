import { Extension } from "@tiptap/core";
import { type EditorState, Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { useApp } from "../../lib/store";
import { suggestMath } from "./detect";

export interface ActiveMathSuggestion {
  from: number;
  to: number;
  latex: string;
}

interface SuggestState {
  active: ActiveMathSuggestion | null;
  /** Sugestão que o usuário recusou com Esc (não volta enquanto não mudar). */
  dismissed: string | null;
}

export const mathSuggestKey = new PluginKey<SuggestState>("mathSuggest");

/** Quanto texto antes do cursor olhar (uma expressão nunca passa disso). */
const LOOKBEHIND = 120;

const keyOf = (s: ActiveMathSuggestion) => `${s.from}|${s.latex}`;

function compute(state: EditorState, dismissed: string | null): ActiveMathSuggestion | null {
  if (!useApp.getState().settings.mathSuggest) return null;
  const { selection } = state;
  if (!selection.empty) return null;
  const $pos = selection.$from;
  const parent = $pos.parent;
  if (!parent.isTextblock || parent.type.spec.code) return null;
  if ($pos.marks().some((m) => m.type.spec.code)) return null;
  const from = Math.max($pos.start(), $pos.pos - LOOKBEHIND);
  // Fórmulas, links de página e quebras de linha viram ￼: 1 caractere = 1 posição.
  const text = state.doc.textBetween(from, $pos.pos, undefined, "￼");
  const found = suggestMath(text);
  if (!found) return null;
  const active = { from: from + found.start, to: from + found.end, latex: found.latex };
  return keyOf(active) === dismissed ? null : active;
}

export function getMathSuggestion(state: EditorState): ActiveMathSuggestion | null {
  return mathSuggestKey.getState(state)?.active ?? null;
}

/**
 * Enquanto você digita, reconhece expressões (3^n, O(n2), "x ao quadrado", lambda…) e oferece
 * trocar por fórmula: Tab aceita, Esc ignora. O balão é desenhado por MathSuggestChip.
 */
export const MathSuggest = Extension.create({
  name: "mathSuggest",
  // Antes da tabela, que usa Tab para pular de célula.
  priority: 1000,

  addCommands() {
    return {
      acceptMathSuggestion:
        () =>
        ({ state, tr, dispatch }) => {
          const active = getMathSuggestion(state);
          const type = state.schema.nodes.inlineMath;
          if (!active || !type) return false;
          if (dispatch) {
            tr.replaceWith(active.from, active.to, type.create({ latex: active.latex }));
            tr.setMeta(mathSuggestKey, { accepted: true });
          }
          return true;
        },
      dismissMathSuggestion:
        () =>
        ({ state, tr, dispatch }) => {
          const active = getMathSuggestion(state);
          if (!active) return false;
          if (dispatch) tr.setMeta(mathSuggestKey, { dismiss: keyOf(active) });
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      Tab: () => this.editor.commands.acceptMathSuggestion(),
      Escape: () => this.editor.commands.dismissMathSuggestion(),
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<SuggestState>({
        key: mathSuggestKey,
        state: {
          init: () => ({ active: null, dismissed: null }),
          apply(tr, prev, _old, state) {
            const meta = tr.getMeta(mathSuggestKey) as { dismiss?: string; accepted?: boolean } | undefined;
            if (meta?.dismiss) return { active: null, dismissed: meta.dismiss };
            if (meta?.accepted) return { active: null, dismissed: null };
            // Só sugere enquanto se digita; mover o cursor esconde o balão.
            if (!tr.docChanged) return tr.selectionSet ? { ...prev, active: null } : prev;
            return { active: compute(state, prev.dismissed), dismissed: prev.dismissed };
          },
        },
        props: {
          decorations(state) {
            const active = getMathSuggestion(state);
            if (!active) return null;
            return DecorationSet.create(state.doc, [Decoration.inline(active.from, active.to, { class: "math-suggest-range" })]);
          },
        },
      }),
    ];
  },
});

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mathSuggest: {
      /** Troca o trecho reconhecido pela fórmula sugerida. */
      acceptMathSuggestion: () => ReturnType;
      /** Esconde a sugestão atual (Esc). */
      dismissMathSuggestion: () => ReturnType;
    };
  }
}
