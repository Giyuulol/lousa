import Mention from "@tiptap/extension-mention";
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { FilePlus2, FileText } from "lucide-react";
import { api } from "../../lib/api";
import { useApp } from "../../lib/store";
import { normalize } from "../../lib/text";
import { floatingSuggestion } from "../suggestion/renderer";
import { SuggestionList, type ListItem } from "../suggestion/SuggestionList";

function PageLinkView({ node }: ReactNodeViewProps) {
  const page = useApp((s) => s.pages.find((p) => p.id === node.attrs.id));
  const select = useApp((s) => s.select);
  const title = page?.title ?? node.attrs.label ?? "Página";
  return (
    <NodeViewWrapper
      as="span"
      className={"page-link" + (page ? "" : " is-missing")}
      title={page ? `Abrir “${title}”` : "Página não encontrada"}
      onClick={() => page && select(page.id)}
    >
      <span aria-hidden>{page?.icon || "📄"}</span> {title}
    </NodeViewWrapper>
  );
}

type PageItem = ListItem & { id: string | null; label: string };

/** Link para outra página do cofre, inserido com `[[`. */
export const PageLink = Mention.extend({
  name: "pageLink",
  addNodeView() {
    return ReactNodeViewRenderer(PageLinkView, { as: "span" });
  },
}).configure({
  renderText: ({ node }) => `[[${node.attrs.label}]]`,
  renderHTML: ({ node }) => ["span", { "data-type": "pageLink", "data-id": node.attrs.id, class: "page-link" }, `📄 ${node.attrs.label}`],
  suggestion: {
    char: "[[",
    allowSpaces: true,
    items: ({ query }): PageItem[] => {
      const q = normalize(query);
      const pages = useApp.getState().pages;
      const matches: PageItem[] = pages
        .filter((p) => normalize(p.title).includes(q))
        .slice(0, 8)
        .map((p) => ({ key: p.id, id: p.id, label: p.title, title: p.title || "Sem título", icon: p.icon || <FileText size={16} />, group: "Páginas" }));
      if (query.trim()) {
        matches.push({ key: "__new", id: null, label: query.trim(), title: `Criar página “${query.trim()}”`, icon: <FilePlus2 size={16} />, group: "Nova" });
      }
      return matches;
    },
    command: ({ editor, range, props }) => {
      const item = props as unknown as PageItem;
      const insert = (id: string, label: string) =>
        editor.chain().focus().insertContentAt(range, [{ type: "pageLink", attrs: { id, label } }, { type: "text", text: " " }]).run();
      if (item.id) insert(item.id, item.label);
      else {
        const current = useApp.getState().currentId;
        // Cria a página como subpágina da atual, sem sair da página em edição.
        api.createPage(current, item.label).then((meta) => {
          useApp.setState((s) => ({ pages: [...s.pages, meta] }));
          insert(meta.id, meta.title);
        });
      }
    },
    render: floatingSuggestion(SuggestionList as never),
  },
});
