import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import type { Editor } from "@tiptap/core";
import { BookPlus, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { addToDictionary, ignoreWord, suggestionsFor } from "./client";
import { type SpellDecoSpec, spellKey } from "./SpellCheck";

interface MenuState {
  word: string;
  from: number;
  to: number;
  x: number;
  y: number;
  suggestions: string[] | null;
}

/** Menu do botão direito sobre uma palavra sublinhada: sugestões, adicionar ao dicionário, ignorar. */
export function SpellMenu({ editor }: { editor: Editor }) {
  const [menu, setMenu] = useState<MenuState | null>(null);

  useEffect(() => {
    const dom = editor.view.dom;
    const onContextMenu = (e: MouseEvent) => {
      const decos = spellKey.getState(editor.state);
      if (!decos) return;
      // Pelo mouse, a posição clicada; pelo teclado (tecla de menu, Shift+F10), o cursor.
      const byKeyboard = e.clientX === 0 && e.clientY === 0;
      const pos = byKeyboard ? editor.state.selection.head : editor.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos;
      if (pos == null) return;
      const hit = decos.find(pos, pos).find((d) => d.from <= pos && pos <= d.to);
      if (!hit) return;
      e.preventDefault();
      const word = (hit.spec as SpellDecoSpec).word;
      const at = byKeyboard ? editor.view.coordsAtPos(hit.to) : { left: e.clientX, bottom: e.clientY };
      setMenu({ word, from: hit.from, to: hit.to, x: at.left, y: at.bottom, suggestions: null });
      void suggestionsFor(word).then((suggestions) =>
        setMenu((cur) => (cur && cur.word === word && cur.from === hit.from ? { ...cur, suggestions } : cur)),
      );
    };
    dom.addEventListener("contextmenu", onContextMenu);
    return () => dom.removeEventListener("contextmenu", onContextMenu);
  }, [editor]);

  const replace = (text: string) => {
    if (!menu) return;
    const { from, to, word } = menu;
    // Só troca se a palavra ainda estiver no mesmo lugar.
    if (editor.state.doc.textBetween(from, to) !== word) return;
    editor.chain().focus().command(({ tr }) => {
      tr.insertText(text, from, to);
      return true;
    }).run();
  };

  return (
    <DropdownMenu.Root open={!!menu} onOpenChange={(o) => !o && setMenu(null)} modal={false}>
      <DropdownMenu.Trigger asChild>
        <span className="spell-anchor" style={{ left: menu?.x ?? 0, top: menu?.y ?? 0 }} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="menu spell-menu"
          align="start"
          sideOffset={6}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            editor.commands.focus();
          }}
        >
          {menu && (
            <>
              <DropdownMenu.Label className="menu-label">“{menu.word}”</DropdownMenu.Label>
              {menu.suggestions === null && <div className="menu-item is-muted">Procurando sugestões…</div>}
              {menu.suggestions?.length === 0 && <div className="menu-item is-muted">Nenhuma sugestão</div>}
              {menu.suggestions?.slice(0, 6).map((s) => (
                <DropdownMenu.Item key={s} className="menu-item spell-suggestion" onSelect={() => replace(s)}>
                  {s}
                </DropdownMenu.Item>
              ))}
              <DropdownMenu.Separator className="menu-sep" />
              <DropdownMenu.Item className="menu-item" onSelect={() => void addToDictionary(menu.word)}>
                <BookPlus size={15} /> Adicionar ao dicionário
              </DropdownMenu.Item>
              <DropdownMenu.Item className="menu-item" onSelect={() => ignoreWord(menu.word)}>
                <EyeOff size={15} /> Ignorar até fechar o app
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
