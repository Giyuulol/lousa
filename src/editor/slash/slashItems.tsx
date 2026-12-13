import type { Editor, Range } from "@tiptap/core";
import {
  Binary, Braces, ChevronRight, Code2, Cpu, Database, FileText, GitBranch, Heading1, Heading2, Heading3, Image as ImageIcon,
  Link2, List, ListChecks, ListOrdered, Minus, Network, PenTool, Pilcrow, Quote, Sigma, SquareFunction, Table, Workflow,
} from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { api } from "../../lib/api";
import { useApp } from "../../lib/store";
import { normalize } from "../../lib/text";
import { CALLOUT_ICONS, CALLOUT_KINDS, CALLOUT_LABELS } from "../callout/kinds";
import { DIAGRAM_TEMPLATES } from "../diagram/renderDiagram";
import { askTableSize, askText, useEditorUi } from "../editorUi";
import { parseTableSize } from "../table/tableSize";
import { buildTruthTable, prettyExpression } from "../truthTable";
import type { ListItem } from "../suggestion/SuggestionList";

export interface SlashItem extends ListItem {
  keywords?: string;
  run(editor: Editor, range: Range): void;
}

const ic = (n: ReactNode) => n;

const openMath = (editor: Editor, range: Range, kind: "inline" | "block", latex = "") => {
  editor.chain().focus().deleteRange(range).run();
  useEditorUi.getState().openMath({ kind, pos: null, latex });
};

/** Abre a escolha de tamanho e insere a tabela onde estava o "/". */
async function insertTableAsk(editor: Editor, range: Range) {
  editor.chain().focus().deleteRange(range).run();
  const choice = await askTableSize();
  if (!choice) {
    editor.commands.focus();
    return;
  }
  editor.chain().focus().insertTable({ rows: choice.rows, cols: choice.cols, withHeaderRow: choice.header }).run();
}

async function insertTruthTable(editor: Editor, range: Range) {
  editor.chain().focus().deleteRange(range).run();
  const answer = await askText({
    title: "Tabela-verdade",
    label: "Expressão booleana",
    placeholder: "(p ∧ q) → ¬r     ou     A and not B -> C",
    hint: "Operadores: ¬ ! ~ not · ∧ & and · ∨ | or · ⊕ ^ xor · → -> · ↔ <-> · constantes 1/0",
    options: [
      { value: "VF", label: "V / F (lógica)" },
      { value: "10", label: "1 / 0 (lógica digital)" },
    ],
  });
  if (!answer?.text.trim()) return;
  try {
    const t = buildTruthTable(answer.text);
    const [T, F] = answer.option === "10" ? ["1", "0"] : ["V", "F"];
    const cell = (type: "tableHeader" | "tableCell", text: string) => ({ type, content: [{ type: "paragraph", content: text ? [{ type: "text", text }] : [] }] });
    const header = { type: "tableRow", content: [...t.variables.map((v) => cell("tableHeader", v)), cell("tableHeader", prettyExpression(answer.text))] };
    const rows = t.rows.map((r) => ({
      type: "tableRow",
      content: [...r.values.map((v) => cell("tableCell", v ? T : F)), cell("tableCell", r.result ? T : F)],
    }));
    editor.chain().focus().insertContent({ type: "table", content: [header, ...rows] }).run();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : String(e));
  }
}

function pickImage(editor: Editor, range: Range) {
  editor.chain().focus().deleteRange(range).run();
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.onchange = () => {
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => editor.chain().focus().setImage({ src: String(reader.result), alt: file.name }).run();
    reader.readAsDataURL(file);
  };
  input.click();
}

const diagram = (key: keyof typeof DIAGRAM_TEMPLATES, icon: ReactNode, description: string, keywords = ""): SlashItem => {
  const t = DIAGRAM_TEMPLATES[key];
  return {
    key: "d-" + key,
    title: t.name,
    description,
    group: "Diagramas por código",
    icon,
    keywords,
    run: (e, r) => e.chain().focus().deleteRange(r).insertDiagram({ engine: t.engine, code: t.code }).run(),
  };
};

export const SLASH_ITEMS: SlashItem[] = [
  // Texto
  { key: "p", title: "Texto", description: "Parágrafo comum", group: "Texto", icon: ic(<Pilcrow size={16} />), keywords: "paragrafo", run: (e, r) => e.chain().focus().deleteRange(r).setParagraph().run() },
  { key: "h1", title: "Título 1", description: "Seção principal", group: "Texto", icon: ic(<Heading1 size={16} />), hint: "#", keywords: "heading cabecalho", run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 1 }).run() },
  { key: "h2", title: "Título 2", description: "Subseção", group: "Texto", icon: ic(<Heading2 size={16} />), hint: "##", keywords: "heading", run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 2 }).run() },
  { key: "h3", title: "Título 3", description: "Tópico", group: "Texto", icon: ic(<Heading3 size={16} />), hint: "###", keywords: "heading", run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 3 }).run() },
  { key: "ul", title: "Lista com marcadores", group: "Texto", icon: ic(<List size={16} />), hint: "-", keywords: "bullet", run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run() },
  { key: "ol", title: "Lista numerada", group: "Texto", icon: ic(<ListOrdered size={16} />), hint: "1.", keywords: "ordenada", run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run() },
  { key: "todo", title: "Lista de tarefas", description: "Checklist de estudo", group: "Texto", icon: ic(<ListChecks size={16} />), hint: "[]", keywords: "todo checklist", run: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run() },
  { key: "quote", title: "Citação", group: "Texto", icon: ic(<Quote size={16} />), hint: ">", run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run() },
  { key: "toggle", title: "Bloco recolhível", description: "Ótimo para respostas de exercícios", group: "Texto", icon: ic(<ChevronRight size={16} />), keywords: "toggle details resposta flashcard", run: (e, r) => e.chain().focus().deleteRange(r).setDetails().run() },
  { key: "hr", title: "Divisor", group: "Texto", icon: ic(<Minus size={16} />), hint: "---", keywords: "linha separador", run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run() },
  { key: "table", title: "Tabela", description: "Você escolhe linhas e colunas", group: "Texto", icon: ic(<Table size={16} />), keywords: "grade linhas colunas", run: insertTableAsk },
  { key: "img", title: "Imagem", description: "Também dá para colar ou arrastar", group: "Texto", icon: ic(<ImageIcon size={16} />), keywords: "foto figura", run: pickImage },

  // Caixas didáticas
  ...CALLOUT_KINDS.map<SlashItem>((k) => ({
    key: "c-" + k,
    title: CALLOUT_LABELS[k],
    description: "Caixa de estudo",
    group: "Estudo",
    icon: CALLOUT_ICONS[k],
    keywords: "caixa callout destaque",
    run: (e, r) => e.chain().focus().deleteRange(r).setCallout(k).run(),
  })),

  // Matemática
  { key: "m-inline", title: "Fórmula na linha", description: "Ou digite $x^2$", group: "Matemática", icon: ic(<Sigma size={16} />), hint: "⌘M", keywords: "math latex equacao", run: (e, r) => openMath(e, r, "inline") },
  { key: "m-block", title: "Bloco de fórmula", description: "Ou digite $$ + espaço", group: "Matemática", icon: ic(<SquareFunction size={16} />), hint: "⌘⇧M", keywords: "math latex equacao display", run: (e, r) => openMath(e, r, "block") },
  { key: "m-matrix", title: "Matriz", group: "Matemática", icon: "[⋯]", keywords: "matrix algebra linear", run: (e, r) => openMath(e, r, "block", "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}") },
  { key: "m-system", title: "Sistema de equações", group: "Matemática", icon: "{", keywords: "sistema linear", run: (e, r) => openMath(e, r, "block", "\\begin{cases} x + y = 2 \\\\ x - y = 0 \\end{cases}") },
  { key: "m-cases", title: "Função por partes", group: "Matemática", icon: "f", keywords: "casos chaves", run: (e, r) => openMath(e, r, "block", "f(n) = \\begin{cases} 1 & \\text{se } n = 0 \\\\ n \\cdot f(n-1) & \\text{caso contrário} \\end{cases}") },
  { key: "m-align", title: "Passo a passo (alinhado)", description: "Demonstrações em várias linhas", group: "Matemática", icon: "=", keywords: "align demonstracao", run: (e, r) => openMath(e, r, "block", "\\begin{aligned} (a+b)^2 &= (a+b)(a+b) \\\\ &= a^2 + 2ab + b^2 \\end{aligned}") },
  { key: "m-truth", title: "Tabela-verdade", description: "Gerada a partir de uma expressão", group: "Matemática", icon: ic(<Binary size={16} />), keywords: "logica booleana verdade", run: insertTruthTable },

  // Código
  { key: "code", title: "Bloco de código", description: "Linguagem detectada automaticamente", group: "Código", icon: ic(<Code2 size={16} />), hint: "```", keywords: "programacao", run: (e, r) => e.chain().focus().deleteRange(r).setCodeBlock().run() },
  ...([
    ["c", "C"], ["python", "Python"], ["java", "Java"], ["portugol", "Portugol"], ["haskell", "Haskell"], ["sql", "SQL"], ["mipsasm", "Assembly MIPS"], ["vhdl", "VHDL"],
  ] as const).map<SlashItem>(([id, label]) => ({
    key: "code-" + id,
    title: `Código ${label}`,
    group: "Código",
    icon: ic(<Braces size={16} />),
    keywords: "programacao",
    run: (e, r) => e.chain().focus().deleteRange(r).setCodeBlock({ language: id }).run(),
  })),

  // Desenhos
  { key: "draw", title: "Desenho livre", description: "Quadro com formas de Computação", group: "Desenhos", icon: ic(<PenTool size={16} />), keywords: "excalidraw drawio quadro diagrama", run: (e, r) => e.chain().focus().deleteRange(r).insertDrawing().run() },
  { key: "draw-aut", title: "Autômato (desenho)", description: "Modelo editável de AFD", group: "Desenhos", icon: ic(<Workflow size={16} />), keywords: "automato afd afn estados", run: (e, r) => e.chain().focus().deleteRange(r).insertDrawing({ template: "automato" }).run() },
  { key: "draw-er", title: "Diagrama ER (desenho)", description: "Modelo editável (Chen)", group: "Desenhos", icon: ic(<Database size={16} />), keywords: "entidade relacionamento banco", run: (e, r) => e.chain().focus().deleteRange(r).insertDrawing({ template: "er" }).run() },
  { key: "draw-circ", title: "Circuito lógico (desenho)", description: "Meio-somador com portas", group: "Desenhos", icon: ic(<Cpu size={16} />), keywords: "porta logica digital and or xor", run: (e, r) => e.chain().focus().deleteRange(r).insertDrawing({ template: "circuito" }).run() },

  // Diagramas por código
  diagram("automatoDot", <Workflow size={16} />, "Graphviz: estados e transições", "automato afd dot"),
  diagram("estados", <Workflow size={16} />, "Mermaid stateDiagram", "automato estados"),
  diagram("er", <Database size={16} />, "Mermaid erDiagram", "banco entidade"),
  diagram("classes", <Network size={16} />, "Mermaid classDiagram", "uml poo orientacao objetos"),
  diagram("fluxograma", <GitBranch size={16} />, "Mermaid flowchart", "algoritmo fluxo"),
  diagram("sequencia", <Network size={16} />, "Mermaid sequenceDiagram", "redes protocolo uml"),
  diagram("processos", <Cpu size={16} />, "Sistemas Operacionais", "so processo"),
  diagram("gantt", <Table size={16} />, "Sistemas Operacionais", "escalonamento round robin"),
  diagram("grafoDot", <Network size={16} />, "Graphviz neato", "grafo arestas pesos"),
  diagram("arvoreDot", <GitBranch size={16} />, "Graphviz", "arvore binaria busca"),

  // Páginas
  {
    key: "subpage", title: "Subpágina", description: "Cria uma página dentro desta", group: "Páginas", icon: ic(<FileText size={16} />), keywords: "pagina nova",
    run: async (e, r) => {
      e.chain().focus().deleteRange(r).run();
      const { currentId } = useApp.getState();
      const meta = await api.createPage(currentId, "Nova subpágina");
      useApp.setState((s) => ({ pages: [...s.pages, meta] }));
      if (currentId) useApp.getState().toggleExpanded(currentId, true);
      e.chain().focus().insertContent([{ type: "pageLink", attrs: { id: meta.id, label: meta.title } }, { type: "text", text: " " }]).run();
    },
  },
  { key: "link", title: "Link para página", description: "Ou digite [[", group: "Páginas", icon: ic(<Link2 size={16} />), keywords: "wiki referencia", run: (e, r) => e.chain().focus().deleteRange(r).insertContent("[[").run() },
];

export function filterSlashItems(query: string): SlashItem[] {
  const q = normalize(query.trim());
  if (!q) return SLASH_ITEMS;
  const found = SLASH_ITEMS.filter((i) => normalize(`${i.title} ${i.description ?? ""} ${i.keywords ?? ""} ${i.group ?? ""}`).includes(q)).slice(0, 30);
  // "/4x3" cria direto uma tabela de 4 linhas e 3 colunas.
  const size = parseTableSize(q);
  if (!size) return found;
  const sized: SlashItem = {
    key: `table-${size.rows}x${size.cols}`,
    title: `Tabela ${size.rows} × ${size.cols}`,
    description: `${size.rows} ${size.rows === 1 ? "linha" : "linhas"} e ${size.cols} ${size.cols === 1 ? "coluna" : "colunas"}`,
    group: "Texto",
    icon: ic(<Table size={16} />),
    run: (e, r) => e.chain().focus().deleteRange(r).insertTable({ ...size, withHeaderRow: true }).run(),
  };
  return [sized, ...found];
}
