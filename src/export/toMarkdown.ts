import type { JSONContent } from "@tiptap/core";
import { CALLOUT_LABELS, type CalloutKind } from "../editor/callout/kinds";

export interface ExportAsset {
  name: string;
  content: string;
  base64?: boolean;
}

/** Marcador trocado pelo Rust pelo nome real da pasta de anexos. */
export const ASSETS_TOKEN = "__ASSETS__";

interface Ctx {
  assets: ExportAsset[];
  counters: Record<string, number>;
}

const escapeText = (s: string) => s.replace(/([\\`*_[\]#<>|])/g, "\\$1");

function next(ctx: Ctx, kind: string): number {
  ctx.counters[kind] = (ctx.counters[kind] ?? 0) + 1;
  return ctx.counters[kind];
}

function inline(nodes: JSONContent[] | undefined, ctx: Ctx): string {
  if (!nodes) return "";
  return nodes.map((n) => inlineNode(n, ctx)).join("");
}

function inlineNode(n: JSONContent, ctx: Ctx): string {
  switch (n.type) {
    case "text": {
      const marks = n.marks ?? [];
      const isCode = marks.some((m) => m.type === "code");
      let s = isCode ? "`" + (n.text ?? "") + "`" : escapeText(n.text ?? "");
      for (const m of marks) {
        if (m.type === "bold") s = `**${s}**`;
        else if (m.type === "italic") s = `*${s}*`;
        else if (m.type === "strike") s = `~~${s}~~`;
        else if (m.type === "highlight") s = `==${s}==`;
        else if (m.type === "underline") s = `<u>${s}</u>`;
        else if (m.type === "subscript") s = `<sub>${s}</sub>`;
        else if (m.type === "superscript") s = `<sup>${s}</sup>`;
      }
      const link = marks.find((m) => m.type === "link");
      if (link) s = `[${s}](${link.attrs?.href ?? ""})`;
      return s;
    }
    case "inlineMath":
      return `$${n.attrs?.latex ?? ""}$`;
    case "hardBreak":
      return "  \n";
    case "pageLink":
      return `[[${n.attrs?.label ?? ""}]]`;
    case "image":
      return imageRef(n, ctx);
    default:
      return inline(n.content, ctx);
  }
}

function imageRef(n: JSONContent, ctx: Ctx): string {
  const src: string = n.attrs?.src ?? "";
  const alt: string = n.attrs?.alt ?? "imagem";
  const m = /^data:image\/([\w+.-]+);base64,(.*)$/s.exec(src);
  if (!m) return `![${alt}](${src})`;
  const ext = m[1] === "jpeg" ? "jpg" : m[1] === "svg+xml" ? "svg" : m[1];
  const name = `imagem-${next(ctx, "imagem")}.${ext}`;
  ctx.assets.push({ name, content: m[2], base64: true });
  return `![${alt}](${ASSETS_TOKEN}/${name})`;
}

const prefixLines = (s: string, first: string, rest = " ".repeat(first.length)) =>
  s.split("\n").map((l, i) => (i === 0 ? first : l ? rest : "") + l).join("\n");

function blocks(nodes: JSONContent[] | undefined, ctx: Ctx, sep = "\n\n"): string {
  return (nodes ?? []).map((n) => block(n, ctx)).filter((s) => s !== "").join(sep);
}

function listItems(n: JSONContent, ctx: Ctx, marker: (i: number) => string): string {
  return (n.content ?? [])
    .map((item, i) => {
      const m = marker(i);
      return prefixLines(blocks(item.content, ctx, "\n"), m);
    })
    .join("\n");
}

function tableCell(cell: JSONContent, ctx: Ctx): string {
  return blocks(cell.content, ctx, " ").replace(/\n+/g, " ").replace(/(?<!\\)\|/g, "\\|").trim();
}

function block(n: JSONContent, ctx: Ctx): string {
  switch (n.type) {
    case "paragraph":
      return inline(n.content, ctx);
    case "heading":
      return "#".repeat(Math.min(6, (n.attrs?.level ?? 1) + 1)) + " " + inline(n.content, ctx);
    case "bulletList":
      return listItems(n, ctx, () => "- ");
    case "orderedList": {
      const start = n.attrs?.start ?? 1;
      return listItems(n, ctx, (i) => `${start + i}. `);
    }
    case "taskList":
      return listItems(n, ctx, (i) => (n.content?.[i]?.attrs?.checked ? "- [x] " : "- [ ] "));
    case "blockquote":
      return prefixLines(blocks(n.content, ctx), "> ", "> ");
    case "horizontalRule":
      return "---";
    case "codeBlock": {
      const lang = n.attrs?.language || n.attrs?.detected || "";
      const code = (n.content ?? []).map((c) => c.text ?? "").join("");
      return "```" + lang + "\n" + code + "\n```";
    }
    case "blockMath":
      return `$$\n${n.attrs?.latex ?? ""}\n$$`;
    case "table": {
      const rows = (n.content ?? []).map((r) => (r.content ?? []).map((c) => tableCell(c, ctx)));
      if (!rows.length) return "";
      const width = Math.max(...rows.map((r) => r.length));
      const line = (r: string[]) => "| " + Array.from({ length: width }, (_, i) => r[i] ?? "").join(" | ") + " |";
      return [line(rows[0]), "| " + Array(width).fill("---").join(" | ") + " |", ...rows.slice(1).map(line)].join("\n");
    }
    case "image":
      return imageRef(n, ctx);
    case "callout": {
      const kind = (n.attrs?.kind ?? "observacao") as CalloutKind;
      const label = CALLOUT_LABELS[kind] ?? "Nota";
      const body = blocks(n.content, ctx);
      return prefixLines(`**${label}.** ${body}`, "> ", "> ");
    }
    case "details": {
      const summary = n.content?.find((c) => c.type === "detailsSummary");
      const content = n.content?.find((c) => c.type === "detailsContent");
      return `<details>\n<summary>${inline(summary?.content, ctx)}</summary>\n\n${blocks(content?.content, ctx)}\n\n</details>`;
    }
    case "drawing": {
      const i = next(ctx, "desenho");
      const name = `desenho-${i}.svg`;
      ctx.assets.push({ name, content: n.attrs?.svg ?? "" });
      return `![Desenho ${i}](${ASSETS_TOKEN}/${name})`;
    }
    case "diagram": {
      const code = n.attrs?.code ?? "";
      if (n.attrs?.engine === "mermaid") return "```mermaid\n" + code + "\n```";
      const i = next(ctx, "diagrama");
      const name = `diagrama-${i}.svg`;
      ctx.assets.push({ name, content: n.attrs?.svg ?? "" });
      return `![Diagrama ${i}](${ASSETS_TOKEN}/${name})\n\n` + "```dot\n" + code + "\n```";
    }
    default:
      return n.content ? blocks(n.content, ctx) : "";
  }
}

/** Converte o documento do editor em Markdown (estilo GitHub/Obsidian) + anexos. */
export function toMarkdown(doc: JSONContent, title: string): { markdown: string; assets: ExportAsset[] } {
  const ctx: Ctx = { assets: [], counters: {} };
  const body = blocks(doc.content, ctx);
  const markdown = `# ${title}\n\n${body}`.replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
  return { markdown, assets: ctx.assets };
}
