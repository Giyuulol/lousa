import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { PenLine } from "lucide-react";
import { useEffect } from "react";
import { useApp } from "../../lib/store";
import { useEditorUi } from "../editorUi";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    drawing: {
      insertDrawing: (options?: { template?: string }) => ReturnType;
    };
  }
}

function DrawingView({ node, getPos, updateAttributes, selected, editor }: ReactNodeViewProps) {
  const { scene, svg, template } = node.attrs as { scene: string | null; svg: string; template: string | null };
  const sketch = useApp((s) => s.settings.drawingStyle === "sketch");

  // Modelos (autômato, ER, circuito) são gerados na primeira exibição.
  useEffect(() => {
    if (scene || !template) return;
    let alive = true;
    import("./excalidrawKit").then(async ({ sceneFromTemplate }) => {
      const result = await sceneFromTemplate(template, { sketch });
      if (alive && result) updateAttributes({ ...result, template: null });
    });
    return () => {
      alive = false;
    };
  }, [scene, template]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = () => {
    const pos = typeof getPos === "function" ? getPos() : undefined;
    if (pos == null || !editor.isEditable) return;
    useEditorUi.getState().openDrawing({ pos, scene, isNew: false });
  };

  return (
    <NodeViewWrapper className={"drawing-block" + (selected ? " is-selected" : "")} data-drag-handle="">
      {svg ? (
        <figure className="drawing-preview" onDoubleClick={open} dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <button type="button" className="drawing-empty" onClick={open}>
          <PenLine size={18} /> {template ? "Preparando desenho…" : "Clique para desenhar"}
        </button>
      )}
      {svg && (
        <div className="block-toolbar" contentEditable={false}>
          <button type="button" className="btn small" onClick={open}>
            <PenLine size={14} /> Editar desenho
          </button>
        </div>
      )}
    </NodeViewWrapper>
  );
}

/** Desenho livre (Excalidraw) dentro da página: autômatos, ER, circuitos… */
export const Drawing = Node.create({
  name: "drawing",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      scene: { default: null, parseHTML: (el) => el.getAttribute("data-scene"), renderHTML: (a) => (a.scene ? { "data-scene": a.scene } : {}) },
      svg: { default: "", parseHTML: (el) => el.querySelector("svg")?.outerHTML ?? "", renderHTML: () => ({}) },
      template: { default: null, rendered: false },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="drawing"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "drawing" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DrawingView);
  },

  addCommands() {
    return {
      insertDrawing:
        (options = {}) =>
        ({ chain, state }) => {
          const pos = state.selection.from;
          const ok = chain()
            .insertContent({ type: this.name, attrs: { scene: null, svg: "", template: options.template ?? null } })
            .run();
          if (ok && !options.template) {
            // Encontra o nó recém-inserido e abre o quadro.
            setTimeout(() => {
              const ed = this.editor;
              let found: number | null = null;
              ed.state.doc.nodesBetween(Math.max(0, pos - 2), Math.min(ed.state.doc.content.size, pos + 4), (n, p) => {
                if (n.type.name === "drawing" && !n.attrs.scene && found === null) found = p;
              });
              if (found !== null) useEditorUi.getState().openDrawing({ pos: found, scene: null, isNew: true });
            }, 0);
          }
          return ok;
        },
    };
  },
});
