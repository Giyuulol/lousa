import type { JSONContent } from "@tiptap/core";
import katex from "katex";
import { toHtml as hastToHtml } from "hast-util-to-html";
import { CALLOUT_ICONS, CALLOUT_LABELS, type CalloutKind } from "../editor/callout/kinds";
import { languageLabel, lowlight } from "../editor/code/languages";
import { renderDiagram } from "../editor/diagram/renderDiagram";
import { KATEX_OPTIONS } from "../editor/math/mathExtensions";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function math(latex: string, display: boolean): string {
  try {
    return katex.renderToString(latex, { ...KATEX_OPTIONS, displayMode: display, output: "html" });
  } catch {
    return `<code>${esc(latex)}</code>`;
  }
}

function code(text: string, lang: string | null): string {
  if (lang && lang !== "plaintext" && lowlight.registered(lang)) {
    try {
      return hastToHtml(lowlight.highlight(lang, text));
    } catch {
      /* texto puro */
    }
  }
  return esc(text);
}

function inline(nodes: JSONContent[] | undefined): string {
  return (nodes ?? []).map(inlineNode).join("");
}

function inlineNode(n: JSONContent): string {
  switch (n.type) {
    case "text": {
      let s = esc(n.text ?? "");
      for (const m of n.marks ?? []) {
        if (m.type === "bold") s = `<strong>${s}</strong>`;
        else if (m.type === "italic") s = `<em>${s}</em>`;
        else if (m.type === "strike") s = `<s>${s}</s>`;
        else if (m.type === "underline") s = `<u>${s}</u>`;
        else if (m.type === "code") s = `<code>${s}</code>`;
        else if (m.type === "highlight") s = `<mark>${s}</mark>`;
        else if (m.type === "subscript") s = `<sub>${s}</sub>`;
        else if (m.type === "superscript") s = `<sup>${s}</sup>`;
        else if (m.type === "link") s = `<a href="${esc(String(m.attrs?.href ?? ""))}">${s}</a>`;
      }
      return s;
    }
    case "inlineMath":
      return math(n.attrs?.latex ?? "", false);
    case "hardBreak":
      return "<br>";
    case "pageLink":
      return `<span class="page-link">📄 ${esc(n.attrs?.label ?? "")}</span>`;
    case "image":
      return image(n);
    default:
      return inline(n.content);
  }
}

function image(n: JSONContent): string {
  const w = n.attrs?.width ? ` style="width:${Number(n.attrs.width)}px"` : "";
  return `<img src="${esc(n.attrs?.src ?? "")}" alt="${esc(n.attrs?.alt ?? "")}"${w}>`;
}

function blocks(nodes: JSONContent[] | undefined): string {
  return (nodes ?? []).map(block).join("\n");
}

function cellAttrs(n: JSONContent): string {
  const a: string[] = [];
  const colspan = Number(n.attrs?.colspan ?? 1);
  const rowspan = Number(n.attrs?.rowspan ?? 1);
  if (colspan > 1) a.push(`colspan="${colspan}"`);
  if (rowspan > 1) a.push(`rowspan="${rowspan}"`);
  return a.length ? " " + a.join(" ") : "";
}

function block(n: JSONContent): string {
  switch (n.type) {
    case "paragraph":
      return `<p>${inline(n.content)}</p>`;
    case "heading": {
      const l = Math.min(6, (n.attrs?.level ?? 1) + 1);
      return `<h${l}>${inline(n.content)}</h${l}>`;
    }
    case "bulletList":
      return `<ul>${(n.content ?? []).map((li) => `<li>${blocks(li.content)}</li>`).join("")}</ul>`;
    case "orderedList":
      return `<ol start="${n.attrs?.start ?? 1}">${(n.content ?? []).map((li) => `<li>${blocks(li.content)}</li>`).join("")}</ol>`;
    case "taskList":
      return `<ul class="task-list">${(n.content ?? [])
        .map((li) => `<li class="${li.attrs?.checked ? "done" : ""}"><input type="checkbox" disabled${li.attrs?.checked ? " checked" : ""}><div>${blocks(li.content)}</div></li>`)
        .join("")}</ul>`;
    case "blockquote":
      return `<blockquote>${blocks(n.content)}</blockquote>`;
    case "horizontalRule":
      return "<hr>";
    case "codeBlock": {
      const lang: string | null = n.attrs?.language || n.attrs?.detected || null;
      const text = (n.content ?? []).map((c) => c.text ?? "").join("");
      const label = lang && lang !== "plaintext" ? `<div class="code-lang">${esc(languageLabel(lang))}</div>` : "";
      return `<div class="code">${label}<pre><code class="hljs">${code(text, lang)}</code></pre></div>`;
    }
    case "blockMath":
      return `<div class="math-block">${math(n.attrs?.latex ?? "", true)}</div>`;
    case "table": {
      const rows = (n.content ?? [])
        .map((r) => `<tr>${(r.content ?? []).map((c) => {
          const tag = c.type === "tableHeader" ? "th" : "td";
          return `<${tag}${cellAttrs(c)}>${blocks(c.content)}</${tag}>`;
        }).join("")}</tr>`)
        .join("");
      return `<div class="table-wrap"><table>${rows}</table></div>`;
    }
    case "image":
      return `<figure class="image">${image(n)}</figure>`;
    case "callout": {
      const kind = (n.attrs?.kind ?? "observacao") as CalloutKind;
      return `<div class="callout callout-${kind}"><div class="callout-label">${CALLOUT_ICONS[kind] ?? ""} ${CALLOUT_LABELS[kind] ?? "Nota"}</div><div class="callout-body">${blocks(n.content)}</div></div>`;
    }
    case "details": {
      const summary = n.content?.find((c) => c.type === "detailsSummary");
      const content = n.content?.find((c) => c.type === "detailsContent");
      return `<details open><summary>${inline(summary?.content)}</summary>${blocks(content?.content)}</details>`;
    }
    case "drawing":
      return n.attrs?.svg ? `<figure class="drawing">${n.attrs.svg}</figure>` : "";
    case "diagram":
      return n.attrs?.svg
        ? `<figure class="diagram">${n.attrs.svg}</figure>`
        : `<pre class="diagram-src">${esc(n.attrs?.code ?? "")}</pre>`;
    default:
      return n.content ? blocks(n.content) : "";
  }
}

/** Preenche SVGs ausentes (diagramas nunca renderizados, desenhos de modelo) antes de exportar. */
export async function ensureRendered(doc: JSONContent, sketch: boolean): Promise<JSONContent> {
  const copy: JSONContent = structuredClone(doc);
  const jobs: Promise<void>[] = [];
  const walk = (n: JSONContent) => {
    if (n.type === "diagram" && !n.attrs?.svg && n.attrs?.code) {
      jobs.push(
        renderDiagram(n.attrs.engine, n.attrs.code)
          .then((svg) => void (n.attrs!.svg = svg))
          .catch(() => {}),
      );
    }
    if (n.type === "drawing" && !n.attrs?.svg && n.attrs?.template) {
      jobs.push(
        import("../editor/diagram/excalidrawKit")
          .then(({ sceneFromTemplate }) => sceneFromTemplate(n.attrs!.template, { sketch }))
          .then((r) => void (r && (n.attrs!.svg = r.svg)))
          .catch(() => {}),
      );
    }
    n.content?.forEach(walk);
  };
  walk(copy);
  await Promise.all(jobs);
  return copy;
}

/** Corpo do documento exportado (usado no HTML e na impressão em PDF). */
export function renderBody(doc: JSONContent, title: string, icon: string | null): string {
  const heading = `<h1 class="doc-title">${icon ? `<span class="doc-icon">${esc(icon)}</span> ` : ""}${esc(title)}</h1>`;
  return `<article class="export-doc">${heading}\n${blocks(doc.content)}</article>`;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/** Troca `url(...)` por data URIs (mantendo só WOFF2) para o HTML funcionar offline em qualquer lugar. */
async function inlineCssUrls(css: string): Promise<string> {
  const slim = css
    .replace(/,\s*url\([^)]*?\.woff\)\s*format\(["']?woff["']?\)/g, "")
    .replace(/,\s*url\([^)]*?\.ttf\)\s*format\(["']?truetype["']?\)/g, "");
  const re = /url\((['"]?)([^'")]+)\1\)/g;
  const urls = [...new Set([...slim.matchAll(re)].map((m) => m[2]).filter((u) => !u.startsWith("data:")))];
  const map = new Map<string, string>();
  await Promise.all(
    urls.map(async (u) => {
      try {
        const res = await fetch(new URL(u, location.href));
        if (res.ok) map.set(u, await blobToDataUrl(await res.blob()));
      } catch {
        /* ignora fonte indisponível */
      }
    }),
  );
  return slim.replace(re, (m, _q, u: string) => (map.has(u) ? `url(${map.get(u)})` : m));
}

/** HTML único e autocontido (fontes, KaTeX, realce de código e desenhos embutidos). */
export async function buildStandaloneHtml(doc: JSONContent, title: string, icon: string | null): Promise<string> {
  const [katexCss, fontRegular, fontBold, fontItalic, fontMono, exportCss] = await Promise.all([
    import("katex/dist/katex.min.css?inline").then((m) => m.default),
    import("@fontsource/atkinson-hyperlegible-next/latin-400.css?inline").then((m) => m.default),
    import("@fontsource/atkinson-hyperlegible-next/latin-700.css?inline").then((m) => m.default),
    import("@fontsource/atkinson-hyperlegible-next/latin-400-italic.css?inline").then((m) => m.default),
    import("@fontsource/atkinson-hyperlegible-mono/latin-400.css?inline").then((m) => m.default),
    import("./export.css?inline").then((m) => m.default),
  ]);
  const css = await inlineCssUrls([fontRegular, fontBold, fontItalic, fontMono, katexCss].join("\n"));
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Lousa">
<title>${esc(title)}</title>
<style>${css}</style>
<style>${exportCss}</style>
</head>
<body class="export-page">
${renderBody(doc, title, icon)}
</body>
</html>
`;
}
