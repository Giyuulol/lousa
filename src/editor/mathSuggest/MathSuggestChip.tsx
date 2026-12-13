import type { Editor } from "@tiptap/core";
import katex from "katex";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { KATEX_OPTIONS } from "../math/mathExtensions";
import { type ActiveMathSuggestion, getMathSuggestion } from "./MathSuggest";

interface Placed {
  suggestion: ActiveMathSuggestion;
  left: number;
  top: number;
}

/** Espera o usuário parar de digitar um instante antes de mostrar o balão. */
const SHOW_DELAY = 160;

function place(editor: Editor, s: ActiveMathSuggestion): Placed | null {
  try {
    const start = editor.view.coordsAtPos(s.from);
    const end = editor.view.coordsAtPos(s.to);
    return { suggestion: s, left: start.left, top: Math.max(start.bottom, end.bottom) + 6 };
  } catch {
    return null;
  }
}

/** Balão "3ⁿ · Tab" que aparece embaixo da expressão reconhecida. */
export function MathSuggestChip({ editor }: { editor: Editor }) {
  const [placed, setPlaced] = useState<Placed | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      window.clearTimeout(timer);
      const s = editor.isFocused ? getMathSuggestion(editor.state) : null;
      if (!s) {
        setPlaced(null);
        return;
      }
      // Já visível: só reposiciona/atualiza. Novo: espera a pausa na digitação.
      setPlaced((cur) => (cur ? place(editor, s) : cur));
      timer = window.setTimeout(() => setPlaced(place(editor, s)), SHOW_DELAY);
    };
    const reposition = () => setPlaced((cur) => (cur ? place(editor, cur.suggestion) : cur));
    editor.on("transaction", update);
    editor.on("blur", update);
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.clearTimeout(timer);
      editor.off("transaction", update);
      editor.off("blur", update);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [editor]);

  const latex = placed?.suggestion.latex;
  const html = useMemo(() => (latex ? katex.renderToString(latex, KATEX_OPTIONS) : ""), [latex]);

  if (!placed) return null;
  return createPortal(
    <button
      type="button"
      className="math-suggest-chip"
      style={{ left: placed.left, top: placed.top }}
      title="Transformar em fórmula (Tab). Esc ignora."
      aria-label={`Sugestão de fórmula: ${placed.suggestion.latex}. Tab para usar, Esc para ignorar.`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor.chain().focus().acceptMathSuggestion().run()}
    >
      <span className="math-suggest-preview" dangerouslySetInnerHTML={{ __html: html }} />
      <kbd>Tab</kbd>
    </button>,
    document.body,
  );
}
