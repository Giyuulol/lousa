import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { Check, Code2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { renderDiagram, type DiagramEngine } from "./renderDiagram";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    diagram: {
      insertDiagram: (options: { engine: DiagramEngine; code: string }) => ReturnType;
    };
  }
}

const ENGINE_LABEL: Record<DiagramEngine, string> = { mermaid: "Mermaid", graphviz: "Graphviz (DOT)" };

function DiagramView({ node, updateAttributes, editor, getPos, selected }: ReactNodeViewProps) {
  const engine = node.attrs.engine as DiagramEngine;
  const code = node.attrs.code as string;
  const [editing, setEditing] = useState<boolean>(!!node.attrs.open);
  const [svg, setSvg] = useState<string>(node.attrs.svg ?? "");
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Renderiza sempre que o código muda e guarda o SVG (para exportar) sem poluir o histórico.
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const out = await renderDiagram(engine, code);
        if (!alive) return;
        setSvg(out);
        setError(null);
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (pos != null && out !== node.attrs.svg && !editor.isDestroyed) {
          editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, "svg", out).setMeta("addToHistory", false));
        }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      }
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [engine, code]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (editing) textRef.current?.focus();
  }, [editing]);

  const done = () => {
    setEditing(false);
    if (node.attrs.open) updateAttributes({ open: false });
  };

  return (
    <NodeViewWrapper className={"diagram-block" + (selected ? " is-selected" : "") + (editing ? " is-editing" : "")}>
      <div className="diagram-header" contentEditable={false}>
        <select
          value={engine}
          aria-label="Motor do diagrama"
          disabled={!editor.isEditable}
          onChange={(e) => updateAttributes({ engine: e.target.value })}
        >
          <option value="mermaid">{ENGINE_LABEL.mermaid}</option>
          <option value="graphviz">{ENGINE_LABEL.graphviz}</option>
        </select>
        <span className="spacer" />
        {editor.isEditable &&
          (editing ? (
            <button type="button" className="btn small primary" onClick={done}>
              <Check size={14} /> Concluir
            </button>
          ) : (
            <button type="button" className="btn small" onClick={() => setEditing(true)}>
              <Code2 size={14} /> Editar código
            </button>
          ))}
      </div>
      <div className="diagram-body" contentEditable={false}>
        {editing && (
          <textarea
            ref={textRef}
            className="diagram-code"
            spellCheck={false}
            value={code}
            onChange={(e) => updateAttributes({ code: e.target.value })}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Tab") {
                e.preventDefault();
                const ta = e.currentTarget;
                const s = ta.selectionStart;
                const v = ta.value.slice(0, s) + "  " + ta.value.slice(ta.selectionEnd);
                updateAttributes({ code: v });
                requestAnimationFrame(() => (ta.selectionStart = ta.selectionEnd = s + 2));
              }
              if (e.key === "Escape" || ((e.metaKey || e.ctrlKey) && e.key === "Enter")) done();
            }}
          />
        )}
        <figure className="diagram-preview" onDoubleClick={() => editor.isEditable && setEditing(true)}>
          {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="muted">Escreva o código do diagrama…</span>}
          {error && <pre className="diagram-error">{error}</pre>}
        </figure>
      </div>
    </NodeViewWrapper>
  );
}

/** Diagrama descrito por código (Mermaid ou Graphviz/DOT). */
export const Diagram = Node.create({
  name: "diagram",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      engine: { default: "mermaid", parseHTML: (el) => el.getAttribute("data-engine") ?? "mermaid", renderHTML: (a) => ({ "data-engine": a.engine }) },
      code: { default: "", parseHTML: (el) => el.getAttribute("data-code") ?? "", renderHTML: (a) => ({ "data-code": a.code }) },
      svg: { default: "", rendered: false },
      open: { default: false, rendered: false },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="diagram"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "diagram" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DiagramView);
  },

  addCommands() {
    return {
      insertDiagram:
        ({ engine, code }) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { engine, code, svg: "", open: true } }),
    };
  },
});
