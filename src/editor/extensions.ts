import type { AnyExtension, Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Typography from "@tiptap/extension-typography";
import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import FileHandler from "@tiptap/extension-file-handler";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { Callout } from "./callout/Callout";
import { CodeBlock } from "./code/CodeBlock";
import { Diagram } from "./diagram/Diagram";
import { Drawing } from "./diagram/Drawing";
import { MathNodes, MathShortcuts } from "./math/mathExtensions";
import { MathSuggest } from "./mathSuggest/MathSuggest";
import { PageLink } from "./pagelink/PageLink";
import { SlashCommand } from "./slash/SlashCommand";
import { SpellCheck } from "../spell/SpellCheck";
import Strike from "@tiptap/extension-strike";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp", "image/svg+xml"];

function insertImages(editor: Editor, files: File[], pos?: number) {
  for (const file of files) {
    const reader = new FileReader();
    reader.onload = () => {
      const node = { type: "image", attrs: { src: String(reader.result), alt: file.name } };
      if (pos != null) editor.chain().insertContentAt(pos, node).focus().run();
      else editor.chain().focus().insertContent(node).run();
    };
    reader.readAsDataURL(file);
  }
}

export function buildExtensions(): AnyExtension[] {
  return [
    StarterKit.configure({
      codeBlock: false,
      strike: false,
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      dropcursor: { color: "var(--accent)", width: 2 },
    }),
    Placeholder.configure({
      placeholder: ({ node }) => {
        if (node.type.name === "heading") return `Título ${node.attrs.level}`;
        if (node.type.name === "detailsSummary") return "Pergunta ou título do bloco";
        return "Digite “/” para comandos, $x$ para fórmulas, [[ para links…";
      },
      includeChildren: true,
    }),
    // ⌘⇧S é da paleta de símbolos; o riscado fica em ⌘⇧X.
    Strike.extend({ addKeyboardShortcuts() { return { "Mod-Shift-x": () => this.editor.commands.toggleStrike() }; } }),
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit.configure({ table: { resizable: true, cellMinWidth: 56 } }),
    Image.configure({ allowBase64: true, resize: { enabled: true, alwaysPreserveAspectRatio: true, minWidth: 60, minHeight: 40 } }),
    Highlight.configure({ multicolor: true }),
    Subscript,
    Superscript,
    Typography.configure({
      // Mantém só setas, travessão e reticências: as outras trocas atrapalham quem escreve código/matemática.
      oneHalf: false, oneQuarter: false, threeQuarters: false, plusMinus: false, notEqual: false, laquo: false, raquo: false,
      multiplication: false, superscriptTwo: false, superscriptThree: false, copyright: false, trademark: false,
      servicemark: false, registeredTrademark: false, openDoubleQuote: false, closeDoubleQuote: false,
      openSingleQuote: false, closeSingleQuote: false,
    }),
    Details.configure({ persist: true, HTMLAttributes: { class: "details" } }),
    DetailsSummary,
    DetailsContent,
    FileHandler.configure({
      allowedMimeTypes: IMAGE_TYPES,
      onDrop: (editor, files, pos) => insertImages(editor, files, pos),
      onPaste: (editor, files) => insertImages(editor, files),
    }),
    CharacterCount,
    CodeBlock,
    MathNodes,
    MathShortcuts,
    MathSuggest,
    Callout,
    Drawing,
    Diagram,
    PageLink,
    SlashCommand,
    SpellCheck,
  ];
}
