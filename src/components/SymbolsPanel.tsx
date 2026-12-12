import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useEditorUi } from "../editor/editorUi";
import { SymbolPalette } from "../editor/math/SymbolPalette";
import type { MathSymbol } from "../editor/math/symbols";
import { useApp } from "../lib/store";

/** Painel lateral com a paleta: insere o símbolo na página (como fórmula ou como texto). */
export function SymbolsPanel() {
  const set = useApp((s) => s.set);
  const [mode, setMode] = useState<"math" | "text">("math");

  const pick = (s: MathSymbol) => {
    const editor = useEditorUi.getState().editor;
    if (!editor) return toast.info("Abra uma página para inserir símbolos.");
    const inCode = editor.isActive("codeBlock") || editor.isActive("code");
    if ((mode === "text" || inCode) && s.unicode) {
      editor.chain().focus().insertContent(s.unicode).run();
    } else if (inCode) {
      editor.chain().focus().insertContent(s.latex).run();
    } else {
      editor.chain().focus().insertInlineMath({ latex: s.latex }).run();
    }
  };

  return (
    <aside className="symbols-panel" aria-label="Paleta de símbolos">
      <header className="panel-header">
        <strong>Símbolos</strong>
        <span className="spacer" />
        <button type="button" className="icon-btn" onClick={() => set({ symbolsOpen: false })} aria-label="Fechar"><X size={17} /></button>
      </header>
      <div className="segmented full" role="radiogroup" aria-label="Inserir como">
        <button type="button" className={mode === "math" ? "is-on" : ""} onClick={() => setMode("math")}>Inserir como fórmula</button>
        <button type="button" className={mode === "text" ? "is-on" : ""} onClick={() => setMode("text")}>Como texto (Unicode)</button>
      </div>
      <SymbolPalette onPick={pick} autoFocus />
    </aside>
  );
}
