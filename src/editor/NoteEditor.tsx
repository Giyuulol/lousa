import type { Editor, JSONContent } from "@tiptap/core";
import DragHandle from "@tiptap/extension-drag-handle-react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Bold, Code, GripVertical, Heading2, Highlighter, Italic, Link, Sigma, Strikethrough, Subscript, Superscript, Underline,
} from "lucide-react";
import { useEffect, useMemo, type ReactNode } from "react";
import { askText, useEditorUi } from "./editorUi";
import { buildExtensions } from "./extensions";
import { MathSuggestChip } from "./mathSuggest/MathSuggestChip";
import { TableMenu } from "./table/TableMenu";
import { SpellMenu } from "../spell/SpellMenu";
import { useApp } from "../lib/store";
import { CellSelection } from "@tiptap/pm/tables";
import { kbd } from "../lib/platform";

interface Props {
  content: JSONContent;
  onChange(editor: Editor): void;
  onReady?(editor: Editor): void;
}

function ToolButton({ active, onClick, title, children }: { active?: boolean; onClick(): void; title: string; children: ReactNode }) {
  return (
    <button
      type="button"
      className={"bubble-btn" + (active ? " is-active" : "")}
      title={title}
      aria-label={title}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function FormatBubble({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      highlight: e.isActive("highlight"),
      link: e.isActive("link"),
      sub: e.isActive("subscript"),
      sup: e.isActive("superscript"),
      h2: e.isActive("heading", { level: 2 }),
    }),
  });

  const setLink = async () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const answer = await askText({ title: "Link", label: "Endereço (URL)", placeholder: "https://…", initial: prev ?? "" });
    if (answer === null) return;
    if (!answer.text.trim()) editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: answer.text.trim() }).run();
  };

  const toMath = () => {
    const { from, to } = editor.state.selection;
    const text = editor.state.doc.textBetween(from, to, " ");
    useEditorUi.getState().openMath({ kind: "inline", pos: null, latex: text });
  };

  return (
    <BubbleMenu
      editor={editor}
      className="bubble-menu"
      shouldShow={({ editor: e, view, state, element }) => {
        const { selection } = state;
        if (!(view.hasFocus() || element.contains(document.activeElement))) return false;
        if (selection.empty || !e.isEditable) return false;
        if ("node" in selection || selection instanceof CellSelection) return false;
        return !e.isActive("codeBlock");
      }}
    >
      <ToolButton title={`Negrito (${kbd("⌘B")})`} active={s.bold} onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={15} /></ToolButton>
      <ToolButton title={`Itálico (${kbd("⌘I")})`} active={s.italic} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={15} /></ToolButton>
      <ToolButton title={`Sublinhado (${kbd("⌘U")})`} active={s.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline size={15} /></ToolButton>
      <ToolButton title="Riscado" active={s.strike} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={15} /></ToolButton>
      <ToolButton title={`Código na linha (${kbd("⌘E")})`} active={s.code} onClick={() => editor.chain().focus().toggleCode().run()}><Code size={15} /></ToolButton>
      <ToolButton title="Marca-texto" active={s.highlight} onClick={() => editor.chain().focus().toggleHighlight({ color: "var(--mark)" }).run()}><Highlighter size={15} /></ToolButton>
      <span className="bubble-sep" />
      <ToolButton title="Subscrito" active={s.sub} onClick={() => editor.chain().focus().toggleSubscript().run()}><Subscript size={15} /></ToolButton>
      <ToolButton title="Sobrescrito" active={s.sup} onClick={() => editor.chain().focus().toggleSuperscript().run()}><Superscript size={15} /></ToolButton>
      <ToolButton title="Transformar em fórmula" onClick={toMath}><Sigma size={15} /></ToolButton>
      <span className="bubble-sep" />
      <ToolButton title="Título" active={s.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={15} /></ToolButton>
      <ToolButton title="Link" active={s.link} onClick={setLink}><Link size={15} /></ToolButton>
    </BubbleMenu>
  );
}

/** Editor de blocos da página (TipTap). */
export function NoteEditor({ content, onChange, onReady }: Props) {
  const extensions = useMemo(buildExtensions, []);
  const editor = useEditor({
    extensions,
    content,
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    editorProps: {
      // O corretor do sistema só entra se o da Lousa estiver desligado (nada de dois sublinhados).
      attributes: () => ({
        class: "prose",
        spellcheck: useApp.getState().settings.spellcheck ? "false" : "true",
        lang: "pt-BR",
        "aria-label": "Conteúdo da página",
      }),
    },
    onUpdate: ({ editor: e }) => onChange(e),
  });

  useEffect(() => {
    if (!editor) return;
    useEditorUi.getState().setEditor(editor);
    onReady?.(editor);
    return () => {
      if (useEditorUi.getState().editor === editor) useEditorUi.getState().setEditor(null);
    };
  }, [editor]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!editor) return null;
  return (
    <>
      <DragHandle editor={editor} className="drag-handle-wrap">
        <div className="drag-handle" title="Arraste para mover o bloco">
          <GripVertical size={16} />
        </div>
      </DragHandle>
      <FormatBubble editor={editor} />
      <MathSuggestChip editor={editor} />
      <TableMenu editor={editor} />
      <SpellMenu editor={editor} />
      <EditorContent editor={editor} className="editor-content" />
    </>
  );
}
