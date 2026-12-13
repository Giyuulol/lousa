import type { Editor } from "@tiptap/core";
import { CellSelection } from "@tiptap/pm/tables";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Columns2PlusLeft, Columns2PlusRight, PanelLeft, PanelTop, Rows2PlusBottom, Rows2PlusTop, TableCellsMerge, TableCellsSplit, Trash2,
} from "lucide-react";
import type { ReactNode } from "react";

/** Altura da barra do topo do app: abaixo disso a tabela está escondida. */
const TOPBAR = 52;

function MenuButton({ title, onClick, disabled, active, children, danger }: {
  title: string;
  onClick(): void;
  disabled?: boolean;
  active?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={"bubble-btn" + (active ? " is-active" : "") + (danger ? " is-danger" : "")}
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Retângulo onde a barra se apoia: o topo da tabela, ou a linha atual se o topo saiu da tela. */
function anchorRect(editor: Editor): DOMRect | null {
  const { $from } = editor.state.selection;
  let table: HTMLElement | null = null;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === "table") {
      table = editor.view.nodeDOM($from.before(d)) as HTMLElement | null;
      break;
    }
  }
  if (!table) return null;
  const box = table.getBoundingClientRect();
  if (box.top >= TOPBAR + 44) return new DOMRect(box.left, box.top, box.width, 1);
  const cell = editor.view.domAtPos($from.pos).node;
  const cellEl = (cell instanceof HTMLElement ? cell : cell.parentElement)?.closest("td, th");
  const top = cellEl ? cellEl.getBoundingClientRect().top : TOPBAR + 44;
  return new DOMRect(box.left, Math.max(top, TOPBAR + 44), box.width, 1);
}

/** Barra sobre a tabela: linhas e colunas em qualquer posição, cabeçalho, mesclar e apagar. */
export function TableMenu({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      inTable: e.isActive("table"),
      canMerge: e.can().mergeCells(),
      canSplit: e.can().splitCell(),
    }),
  });

  const run = (fn: (c: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => fn(editor.chain().focus()).run();

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="tableMenu"
      className="bubble-menu table-menu"
      shouldShow={({ editor: e, view, state, element }) => {
        // Sem foco, nada de barra: senão ela aparece antes de o editor entrar na tela e fica presa fora dele.
        if (!(view.hasFocus() || element.contains(document.activeElement)) || !e.isEditable) return false;
        return e.isActive("table") && (state.selection.empty || state.selection instanceof CellSelection);
      }}
      getReferencedVirtualElement={() => {
        const rect = anchorRect(editor);
        return rect ? { getBoundingClientRect: () => rect, getClientRects: () => [rect] } : null;
      }}
      options={{ placement: "top-start", offset: 8, flip: false, shift: { padding: 8 } }}
    >
      {s.inTable && (
        <>
          <MenuButton title="Linha acima" onClick={() => run((c) => c.addRowBefore())}><Rows2PlusTop size={16} /></MenuButton>
          <MenuButton title="Linha abaixo" onClick={() => run((c) => c.addRowAfter())}><Rows2PlusBottom size={16} /></MenuButton>
          <MenuButton title="Coluna à esquerda" onClick={() => run((c) => c.addColumnBefore())}><Columns2PlusLeft size={16} /></MenuButton>
          <MenuButton title="Coluna à direita" onClick={() => run((c) => c.addColumnAfter())}><Columns2PlusRight size={16} /></MenuButton>
          <span className="bubble-sep" />
          <MenuButton title="Primeira linha como cabeçalho" onClick={() => run((c) => c.toggleHeaderRow())}><PanelTop size={16} /></MenuButton>
          <MenuButton title="Primeira coluna como cabeçalho" onClick={() => run((c) => c.toggleHeaderColumn())}><PanelLeft size={16} /></MenuButton>
          {s.canSplit && !s.canMerge ? (
            <MenuButton title="Dividir célula" onClick={() => run((c) => c.splitCell())}><TableCellsSplit size={16} /></MenuButton>
          ) : (
            <MenuButton title="Mesclar células (selecione várias arrastando)" disabled={!s.canMerge} onClick={() => run((c) => c.mergeCells())}><TableCellsMerge size={16} /></MenuButton>
          )}
          <span className="bubble-sep" />
          <MenuButton title="Apagar linha" danger onClick={() => run((c) => c.deleteRow())}><Trash2 size={14} /><span className="bubble-label">linha</span></MenuButton>
          <MenuButton title="Apagar coluna" danger onClick={() => run((c) => c.deleteColumn())}><Trash2 size={14} /><span className="bubble-label">coluna</span></MenuButton>
          <MenuButton title="Apagar tabela" danger onClick={() => run((c) => c.deleteTable())}><Trash2 size={14} /><span className="bubble-label">tabela</span></MenuButton>
        </>
      )}
    </BubbleMenu>
  );
}
