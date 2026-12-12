import CodeBlockBase from "@tiptap/extension-code-block";
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";
import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { detectLanguage } from "./detect";
import { LANGUAGES, languageLabel } from "./languages";
import { codeHighlightPlugin } from "./highlightPlugin";

const GROUPS = ["Disciplinas da grade", "Web e scripts", "Outras"] as const;

function CodeBlockView({ node, updateAttributes, editor, getPos }: ReactNodeViewProps) {
  const language: string | null = node.attrs.language || null;
  const detected: string | null = node.attrs.detected || null;
  const effective = language ?? detected;
  const [copied, setCopied] = useState(false);
  const text = node.textContent;

  // Detecta a linguagem quando o usuário não escolheu uma (com atraso, enquanto digita).
  useEffect(() => {
    if (language) return;
    let alive = true;
    const t = setTimeout(async () => {
      const lang = await detectLanguage(text);
      if (!alive || lang === detected) return;
      const pos = typeof getPos === "function" ? getPos() : undefined;
      if (pos == null || editor.isDestroyed) return;
      const current = editor.state.doc.nodeAt(pos);
      if (!current || current.type.name !== node.type.name) return;
      editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, "detected", lang).setMeta("addToHistory", false));
    }, 450);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [text, language]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = useMemo(
    () =>
      GROUPS.map((g) => (
        <optgroup key={g} label={g}>
          {LANGUAGES.filter((l) => l.group === g).map((l) => (
            <option key={l.id} value={l.id}>{l.label}</option>
          ))}
        </optgroup>
      )),
    [],
  );

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <NodeViewWrapper className="code-block" data-language={effective ?? "plaintext"}>
      <div className="code-header" contentEditable={false}>
        <select
          className="code-lang-select"
          aria-label="Linguagem do código"
          value={language ?? "auto"}
          disabled={!editor.isEditable}
          onChange={(e) => updateAttributes({ language: e.target.value === "auto" ? null : e.target.value })}
        >
          <option value="auto">Automático{detected ? ` · ${languageLabel(detected)}` : ""}</option>
          {options}
        </select>
        {!language && (
          <span className="code-detected" title="Linguagem identificada automaticamente">
            {detected ? `detectado: ${languageLabel(detected)}` : text.trim() ? "texto simples" : "digite o código…"}
          </span>
        )}
        <button type="button" className="icon-btn code-copy" onClick={copy} title="Copiar código" aria-label="Copiar código">
          {copied ? <Check size={15} /> : <Copy size={15} />}
        </button>
      </div>
      <pre spellCheck={false}>
        <NodeViewContent<"code"> as="code" className={`hljs language-${effective ?? "plaintext"}`} />
      </pre>
    </NodeViewWrapper>
  );
}

/** Bloco de código com realce (highlight.js) e detecção automática da linguagem. */
export const CodeBlock = CodeBlockBase.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      detected: { default: null, rendered: false, keepOnSplit: false },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },
  addProseMirrorPlugins() {
    return [...(this.parent?.() ?? []), codeHighlightPlugin(this.name)];
  },
}).configure({ enableTabIndentation: true, tabSize: 4, defaultLanguage: null, HTMLAttributes: { spellcheck: "false" } });
