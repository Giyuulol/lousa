import * as Dialog from "@radix-ui/react-dialog";
import katex from "katex";
import { Keyboard, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useEditorUi } from "../editorUi";
import { KATEX_OPTIONS } from "./mathExtensions";
import { SymbolPalette } from "./SymbolPalette";
import type { MathSymbol } from "./symbols";
import { kbd } from "../../lib/platform";

type MathField = HTMLElement & {
  value: string;
  setValue(v: string, opts?: Record<string, unknown>): void;
  insert(s: string, opts?: Record<string, unknown>): boolean;
  focus(): void;
};

let mathliveReady: Promise<void> | null = null;
function loadMathLive() {
  mathliveReady ??= import("mathlive").then(({ MathfieldElement }) => {
    MathfieldElement.fontsDirectory = "/vendor/mathlive/fonts";
    MathfieldElement.soundsDirectory = null;
  });
  return mathliveReady;
}

const isInKeyboard = (t: EventTarget | null) => t instanceof Element && !!t.closest(".ML__keyboard");

/** Editor de fórmulas: visual (MathLive) + LaTeX + prévia (KaTeX) + paleta de símbolos. */
export function MathEditorDialog() {
  const target = useEditorUi((s) => s.math);
  const editor = useEditorUi((s) => s.editor);
  const close = useEditorUi((s) => s.closeMath);
  const [latex, setLatex] = useState("");
  const [kind, setKind] = useState<"inline" | "block">("inline");
  const [ready, setReady] = useState(false);
  const fieldRef = useRef<MathField | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const lastFocus = useRef<"field" | "text">("field");

  useEffect(() => {
    if (!target) return;
    setLatex(target.latex);
    setKind(target.kind);
    loadMathLive().then(() => setReady(true));
  }, [target]);

  // Liga o campo visual quando ele aparece.
  useEffect(() => {
    const mf = fieldRef.current;
    if (!mf || !ready || !target) return;
    mf.setValue(target.latex, { silenceNotifications: true });
    const onInput = () => setLatex(mf.value);
    const onFocus = () => (lastFocus.current = "field");
    mf.addEventListener("input", onInput);
    mf.addEventListener("focus", onFocus);
    setTimeout(() => mf.focus(), 50);
    return () => {
      mf.removeEventListener("input", onInput);
      mf.removeEventListener("focus", onFocus);
    };
  }, [ready, target]);

  useEffect(() => () => window.mathVirtualKeyboard?.hide(), []);

  if (!target) return null;
  const isNew = target.pos === null;

  const finish = () => {
    window.mathVirtualKeyboard?.hide();
    close();
  };

  const save = () => {
    if (!editor) return finish();
    const value = latex.trim();
    const chain = editor.chain().focus();
    if (target.pos === null) {
      if (value) {
        if (kind === "inline") chain.insertInlineMath({ latex: value }).run();
        else chain.insertBlockMath({ latex: value }).run();
      }
    } else if (!value) {
      if (target.kind === "inline") chain.deleteInlineMath({ pos: target.pos }).run();
      else chain.deleteBlockMath({ pos: target.pos }).run();
    } else if (target.kind === "inline") {
      chain.updateInlineMath({ latex: value, pos: target.pos }).run();
    } else {
      chain.updateBlockMath({ latex: value, pos: target.pos }).run();
    }
    finish();
  };

  const remove = () => {
    if (editor && target.pos !== null) {
      const chain = editor.chain().focus();
      if (target.kind === "inline") chain.deleteInlineMath({ pos: target.pos }).run();
      else chain.deleteBlockMath({ pos: target.pos }).run();
    }
    finish();
  };

  const cancel = () => {
    // Bloco recém-criado e vazio: remove para não deixar um nó invisível.
    if (editor && target.pos !== null && !target.latex.trim()) {
      const node = editor.state.doc.nodeAt(target.pos);
      if (node && !String(node.attrs.latex ?? "").trim()) {
        if (target.kind === "inline") editor.chain().deleteInlineMath({ pos: target.pos }).run();
        else editor.chain().deleteBlockMath({ pos: target.pos }).run();
      }
    }
    finish();
  };

  const pick = (s: MathSymbol) => {
    const mf = fieldRef.current;
    if (lastFocus.current === "text" && textRef.current) {
      const ta = textRef.current;
      const plain = s.latex;
      const start = ta.selectionStart;
      const next = ta.value.slice(0, start) + plain + ta.value.slice(ta.selectionEnd);
      setLatex(next);
      mf?.setValue(next, { silenceNotifications: true });
      requestAnimationFrame(() => {
        ta.focus();
        ta.selectionStart = ta.selectionEnd = start + plain.length;
      });
      return;
    }
    if (mf) {
      mf.insert(s.template ?? s.latex, { format: "latex", selectionMode: "placeholder", focus: true });
      setLatex(mf.value);
    }
  };

  let preview = "";
  try {
    preview = katex.renderToString(latex || "\\text{(vazia)}", { ...KATEX_OPTIONS, displayMode: kind === "block" });
  } catch (e) {
    preview = `<span class="math-error">${String(e)}</span>`;
  }

  return (
    <Dialog.Root open onOpenChange={(o) => !o && cancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className="dialog math-dialog"
          aria-describedby={undefined}
          onPointerDownOutside={(e) => isInKeyboard(e.target) && e.preventDefault()}
          onInteractOutside={(e) => isInKeyboard(e.target) && e.preventDefault()}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              save();
            }
          }}
        >
          <div className="math-main">
            <header className="dialog-header">
              <Dialog.Title>{isNew ? "Nova fórmula" : "Editar fórmula"}</Dialog.Title>
              {isNew ? (
                <div className="segmented" role="radiogroup" aria-label="Tipo de fórmula">
                  <button type="button" role="radio" aria-checked={kind === "inline"} className={kind === "inline" ? "is-on" : ""} onClick={() => setKind("inline")}>
                    Na linha
                  </button>
                  <button type="button" role="radio" aria-checked={kind === "block"} className={kind === "block" ? "is-on" : ""} onClick={() => setKind("block")}>
                    Em bloco
                  </button>
                </div>
              ) : (
                <span className="pill">{kind === "inline" ? "Na linha" : "Em bloco"}</span>
              )}
              <Dialog.Close className="icon-btn" aria-label="Fechar"><X size={18} /></Dialog.Close>
            </header>

            <label className="field-label">Editor visual</label>
            <div className="mathfield-wrap">
              {ready ? (
                <math-field
                  ref={(el) => {
                    fieldRef.current = el as MathField | null;
                  }}
                  math-virtual-keyboard-policy="manual"
                  smart-fence="on"
                  className="mathfield"
                />
              ) : (
                <div className="mathfield mathfield-loading">Carregando editor…</div>
              )}
              <button
                type="button"
                className="btn ghost"
                title="Mostrar/ocultar teclado matemático"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  const kb = window.mathVirtualKeyboard;
                  if (!kb) return;
                  if (kb.visible) kb.hide();
                  else {
                    fieldRef.current?.focus();
                    kb.show();
                  }
                }}
              >
                <Keyboard size={16} /> Teclado
              </button>
            </div>

            <label className="field-label" htmlFor="latex-src">LaTeX</label>
            <textarea
              id="latex-src"
              ref={textRef}
              className="latex-src"
              spellCheck={false}
              rows={3}
              value={latex}
              onFocus={() => (lastFocus.current = "text")}
              onChange={(e) => {
                setLatex(e.target.value);
                fieldRef.current?.setValue(e.target.value, { silenceNotifications: true });
              }}
              placeholder={"\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}"}
            />

            <label className="field-label">Prévia</label>
            <div className={"math-preview" + (kind === "block" ? " is-block" : "")} dangerouslySetInnerHTML={{ __html: preview }} />

            <footer className="dialog-footer">
              {!isNew && (
                <button type="button" className="btn danger ghost" onClick={remove}>
                  <Trash2 size={15} /> Remover
                </button>
              )}
              <span className="spacer" />
              <button type="button" className="btn" onClick={cancel}>Cancelar</button>
              <button type="button" className="btn primary" onClick={save}>
                Salvar <kbd>{kbd("⌘↩")}</kbd>
              </button>
            </footer>
          </div>
          <aside className="math-side">
            <SymbolPalette compact onPick={pick} />
          </aside>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
