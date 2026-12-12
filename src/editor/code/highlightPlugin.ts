import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { Root, RootContent } from "hast";
import { lowlight } from "./languages";

type Span = { from: number; to: number; cls: string };

/** Achata a árvore HAST do lowlight em trechos com classes. */
function flatten(nodes: RootContent[], classes: string[], out: Array<{ text: string; cls: string[] }>) {
  for (const n of nodes) {
    if (n.type === "text") out.push({ text: n.value, cls: classes });
    else if (n.type === "element") {
      const own = (n.properties?.className as string[] | undefined) ?? [];
      flatten(n.children as RootContent[], [...classes, ...own], out);
    }
  }
}

/** Cache por nó: nós do ProseMirror são imutáveis, então blocos não editados não são re-realçados. */
const cache = new WeakMap<PMNode, Span[]>();

function spansFor(node: PMNode): Span[] {
  const hit = cache.get(node);
  if (hit) return hit;
  const lang: string | null = node.attrs.language || node.attrs.detected;
  const spans: Span[] = [];
  if (lang && lang !== "plaintext" && lowlight.registered(lang)) {
    let tree: Root;
    try {
      tree = lowlight.highlight(lang, node.textContent);
    } catch {
      cache.set(node, spans);
      return spans;
    }
    const parts: Array<{ text: string; cls: string[] }> = [];
    flatten(tree.children, [], parts);
    let offset = 0;
    for (const p of parts) {
      const to = offset + p.text.length;
      if (p.cls.length) spans.push({ from: offset, to, cls: p.cls.join(" ") });
      offset = to;
    }
  }
  cache.set(node, spans);
  return spans;
}

function decorate(doc: PMNode, typeName: string): DecorationSet {
  const decos: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== typeName) return true;
    const start = pos + 1;
    for (const s of spansFor(node)) decos.push(Decoration.inline(start + s.from, start + s.to, { class: s.cls }));
    return false;
  });
  return DecorationSet.create(doc, decos);
}

export function codeHighlightPlugin(typeName: string) {
  const key = new PluginKey("codeHighlight");
  return new Plugin({
    key,
    state: {
      init: (_, { doc }) => decorate(doc, typeName),
      apply: (tr, set) => (tr.docChanged ? decorate(tr.doc, typeName) : set),
    },
    props: {
      decorations(state) {
        return key.getState(state);
      },
    },
  });
}
