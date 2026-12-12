import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { CALLOUT_ICONS, CALLOUT_KINDS, CALLOUT_LABELS, type CalloutKind } from "./kinds";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (kind: CalloutKind) => ReturnType;
    };
  }
}

function CalloutView({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const kind = (node.attrs.kind ?? "observacao") as CalloutKind;
  return (
    <NodeViewWrapper className={`callout callout-${kind}`} data-kind={kind}>
      <div className="callout-label" contentEditable={false}>
        <span className="callout-icon" aria-hidden>{CALLOUT_ICONS[kind]}</span>
        <select
          className="callout-select"
          value={kind}
          disabled={!editor.isEditable}
          aria-label="Tipo de caixa"
          onChange={(e) => updateAttributes({ kind: e.target.value })}
        >
          {CALLOUT_KINDS.map((k) => (
            <option key={k} value={k}>{CALLOUT_LABELS[k]}</option>
          ))}
        </select>
      </div>
      <NodeViewContent className="callout-body" />
    </NodeViewWrapper>
  );
}

/** Caixas didáticas: Definição, Teorema, Lema, Prova, Exemplo… */
export const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: "definicao",
        parseHTML: (el) => el.getAttribute("data-kind") ?? "definicao",
        renderHTML: (attrs) => ({ "data-kind": attrs.kind }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "callout" }), 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView);
  },

  addCommands() {
    return {
      setCallout:
        (kind) =>
        ({ commands }) =>
          commands.wrapIn(this.name, { kind }),
    };
  },
});
