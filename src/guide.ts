import type { JSONContent } from "@tiptap/core";
import { CALLOUT_LABELS } from "./editor/callout/kinds";
import { DIAGRAM_TEMPLATES } from "./editor/diagram/renderDiagram";
import { SLASH_ITEMS, type SlashItem } from "./editor/slash/slashItems";
import { api } from "./lib/api";
import { useApp } from "./lib/store";
import { fileManagerName, isMac, kbd } from "./lib/platform";
import { normalize } from "./lib/text";
import type { PageMeta } from "./lib/types";

export const GUIDE_TITLE = "Guia de comandos";
const GUIDE_ICON = "🧭";

// ---------- construtores de nós ----------
const t = (text: string, marks?: JSONContent["marks"]): JSONContent => ({ type: "text", text, ...(marks ? { marks } : {}) });
const b = (text: string) => t(text, [{ type: "bold" }]);
const c = (text: string) => t(text, [{ type: "code" }]);
const k = (mac: string) => c(kbd(mac));
const p = (...content: JSONContent[]): JSONContent => (content.length ? { type: "paragraph", content } : { type: "paragraph" });
const h = (level: number, text: string): JSONContent => ({ type: "heading", attrs: { level }, content: [t(text)] });
const m = (latex: string): JSONContent => ({ type: "inlineMath", attrs: { latex } });
const li = (...content: JSONContent[]): JSONContent => ({ type: "listItem", content: [p(...content)] });
const ul = (...items: JSONContent[]): JSONContent => ({ type: "bulletList", content: items });
const callout = (kind: string, ...content: JSONContent[]): JSONContent => ({ type: "callout", attrs: { kind }, content });

type Cell = JSONContent[];
const cell = (header: boolean, content: Cell): JSONContent => ({
  type: header ? "tableHeader" : "tableCell",
  attrs: { colspan: 1, rowspan: 1, colwidth: null },
  content: [p(...content)],
});
const table = (head: string[], rows: Cell[][]): JSONContent => ({
  type: "table",
  content: [
    { type: "tableRow", content: head.map((x) => cell(true, [t(x)])) },
    ...rows.map((r) => ({ type: "tableRow", content: r.map((x) => cell(false, x)) })),
  ],
});

// ---------- menu "/" ----------
/** Para que serve cada caixa de estudo. */
const CALLOUT_USE: Record<string, string> = {
  definicao: "Conceito formal (ex.: o que é um AFD)",
  teorema: "Enunciado importante, como o Teorema Mestre",
  lema: "Resultado auxiliar usado numa prova",
  corolario: "Consequência direta de um teorema",
  prova: "Demonstração passo a passo",
  exemplo: "Caso concreto resolvido",
  observacao: "Comentário ou ressalva",
  atencao: "Pegadinha de prova ou erro comum",
  dica: "Atalho de raciocínio",
  exercicio: "Enunciado; guarde a resposta num bloco recolhível",
};
const EXTRA_DESC: Record<string, string> = {
  ul: "Tópicos soltos",
  ol: "Passos em ordem",
  quote: "Trecho de livro ou da aula",
  "m-matrix": "Matriz 2 × 2 pronta para editar",
  "m-system": "Várias equações com chave",
  "m-cases": "Definições recursivas, como fatorial",
};

/** Palavra que, digitada depois da "/", encontra o comando: a mais longa do título. */
function slashWord(item: SlashItem): string {
  const words = item.title.replace(/[()]/g, " ").split(/\s+/).filter(Boolean);
  let best = words[0] ?? item.title;
  for (const w of words) if (w.length >= best.length) best = w;
  return "/" + best.toLowerCase();
}

function describe(item: SlashItem): string {
  if (item.key.startsWith("c-")) return CALLOUT_USE[item.key.slice(2)] ?? item.description ?? "";
  if (item.key.startsWith("code-")) return `Já começa em ${item.title.replace("Código ", "")}`;
  return EXTRA_DESC[item.key] ?? item.description ?? "";
}

function slashTables(): JSONContent[] {
  const groups = new Map<string, SlashItem[]>();
  for (const item of SLASH_ITEMS) {
    const g = item.group ?? "Outros";
    groups.set(g, [...(groups.get(g) ?? []), item]);
  }
  const out: JSONContent[] = [];
  for (const [group, items] of groups) {
    out.push(h(3, group));
    out.push(
      table(
        ["Comando", "Digite", "Para quê"],
        items.map((i) => {
          const d = describe(i);
          const how: Cell = [c(slashWord(i))];
          if (i.hint) how.push(t(" ou "), k(i.hint));
          return [[b(i.title)], how, d ? [t(d)] : []];
        }),
      ),
    );
  }
  return out;
}

// ---------- página ----------
export function buildGuide(): JSONContent {
  return {
    type: "doc",
    content: [
      p(t("Tudo o que a Lousa sabe fazer, num lugar só. Para voltar aqui, aperte "), k("⌘K"), t(" e digite "), b("guia"), t(".")),
      callout("dica", p(t("Comece pelo "), b("/"), t(": em qualquer linha vazia ele abre o menu de blocos. Continue digitando para filtrar, use as setas e "), c("Enter"), t(" para inserir."))),

      h(1, "Menu de blocos ( / )"),
      p(t("A coluna “Digite” mostra uma palavra que encontra o comando. Não precisa de acento: "), c("/formula"), t(" também funciona.")),
      ...slashTables(),

      h(1, "Enquanto você digita"),
      p(t("Estes atalhos de Markdown viram formatação assim que você termina de escrever:")),
      table(
        ["Digite", "Vira"],
        [
          [[c("# "), t(" · "), c("## "), t(" · "), c("### ")], [t("Título 1, 2 e 3")]],
          [[c("- "), t(" ou "), c("* ")], [t("Lista com marcadores")]],
          [[c("1. ")], [t("Lista numerada")]],
          [[c("[ ] ")], [t("Lista de tarefas")]],
          [[c("> ")], [t("Citação")]],
          [[c("```"), t(" e Enter")], [t("Bloco de código (ou "), c("```python"), t(" para já escolher a linguagem)")]],
          [[c("---")], [t("Divisor")]],
          [[c("**texto**")], [b("Negrito")]],
          [[c("*texto*")], [t("Itálico", [{ type: "italic" }])]],
          [[c("`texto`")], [c("Código na linha")]],
          [[c("~~texto~~")], [t("Riscado", [{ type: "strike" }])]],
          [[c("==texto==")], [t("Marca-texto", [{ type: "highlight" }])]],
          [[c("$x^2$")], [t("Fórmula na linha: "), m("x^2")]],
          [[c("$$"), t(" e espaço")], [t("Bloco de fórmula")]],
          [[c("[[")], [t("Link para outra página (escolha na lista ou crie uma nova)")]],
          [[c("->"), t(" · "), c("<-"), t(" · "), c("--"), t(" · "), c("...")], [t("→ · ← · — · …")]],
        ],
      ),

      h(1, "Atalhos de teclado"),
      h(3, "No app"),
      table(
        ["Atalho", "O que faz"],
        [
          [[k("⌘K")], [t("Buscar páginas e conteúdo, e rodar ações")]],
          [[k("⌘N")], [t("Nova página")]],
          [[k("⌘\\")], [t("Mostrar ou ocultar a barra lateral")]],
          [[k("⌘⇧L")], [t("Alternar modo claro e escuro")]],
          [[k("⌘⇧S")], [t("Paleta de símbolos matemáticos")]],
          [[k("⌘P")], [t("Exportar a página em PDF")]],
          [[k("⌘⇧P")], [t("Começar ou pausar o pomodoro")]],
          [[k("⌘S")], [t("Salvar agora (o salvamento já é automático)")]],
          ...(isMac ? [[[k("⌘Q")], [t("Encerrar (salva antes de sair)")]] as Cell[]] : []),
        ],
      ),
      h(3, "No texto"),
      table(
        ["Atalho", "O que faz"],
        [
          [[k("⌘B"), t(" · "), k("⌘I"), t(" · "), k("⌘U")], [t("Negrito · itálico · sublinhado")]],
          [[k("⌘E")], [t("Código na linha")]],
          [[k("⌘⇧X")], [t("Riscado")]],
          [[k("⌘⇧H")], [t("Marca-texto")]],
          [[k("⌘,"), t(" · "), k("⌘.")], [t("Subscrito · sobrescrito (H"), t("2", [{ type: "subscript" }]), t("O, x"), t("2", [{ type: "superscript" }]), t(")")]],
          [[k("⌘⌥1"), t(" · "), k("⌘⌥2"), t(" · "), k("⌘⌥3")], [t("Título 1, 2 e 3")]],
          [[k("⌘⇧8"), t(" · "), k("⌘⇧7"), t(" · "), k("⌘⇧9")], [t("Marcadores · numerada · tarefas")]],
          [[k("⌘⇧B")], [t("Citação")]],
          [[k("⌘⌥C")], [t("Bloco de código")]],
          [[k("⌘M"), t(" · "), k("⌘⇧M")], [t("Fórmula na linha · bloco de fórmula")]],
          [[c("Tab"), t(" · "), k("⇧Tab")], [t("Entrar ou sair de um nível na lista")]],
          [[k("⇧↩")], [t("Quebra de linha sem criar novo parágrafo")]],
          [[k("⌘Z"), t(" · "), k("⌘⇧Z")], [t("Desfazer · refazer")]],
          [[k("⌘↩")], [t("Concluir a fórmula ou o diagrama que está editando")]],
          [[c("Esc")], [t("Fechar menus e janelas")]],
        ],
      ),
      p(t("Selecione um trecho para ver a barra de formatação flutuante: ela também cria links e transforma o texto selecionado em fórmula.")),

      h(1, "Fórmulas"),
      ul(
        li(t("Clique numa fórmula para abrir o editor visual. Ele tem um teclado matemático (botão do teclado) e mostra o resultado enquanto você digita.")),
        li(t("Você pode escrever em LaTeX ou montar a fórmula clicando nos símbolos.")),
        li(t("A paleta "), b("Σ Símbolos"), t(" ("), k("⌘⇧S"), t(") busca em português: “pertence”, “junção”, “para todo”, “delta”… No texto ela insere fórmula; dentro de código, o caractere Unicode.")),
      ),
      p(t("LaTeX que aparece muito no curso:")),
      table(
        ["Você escreve", "Aparece", "Onde usa"],
        [
          [[c("\\forall x \\, \\exists y")], [m("\\forall x \\, \\exists y")], [t("Lógica")]],
          [[c("p \\land q \\to \\neg r")], [m("p \\land q \\to \\neg r")], [t("Lógica proposicional")]],
          [[c("A \\cup B \\subseteq C")], [m("A \\cup B \\subseteq C")], [t("Conjuntos")]],
          [[c("\\mathbb{N}, \\mathbb{Z}, \\mathbb{R}")], [m("\\mathbb{N}, \\mathbb{Z}, \\mathbb{R}")], [t("Conjuntos numéricos")]],
          [[c("\\delta(q_0, a) = q_1")], [m("\\delta(q_0, a) = q_1")], [t("Autômatos")]],
          [[c("w \\in \\Sigma^*")], [m("w \\in \\Sigma^*")], [t("Linguagens formais")]],
          [[c("O(n \\log n)")], [m("O(n \\log n)")], [t("Complexidade")]],
          [[c("\\lfloor n/2 \\rfloor")], [m("\\lfloor n/2 \\rfloor")], [t("Análise de algoritmos")]],
          [[c("\\sum_{i=1}^{n} i")], [m("\\sum_{i=1}^{n} i")], [t("Somatórios")]],
          [[c("\\binom{n}{k}")], [m("\\binom{n}{k}")], [t("Combinatória")]],
          [[c("\\frac{a}{b}, \\sqrt{x}, x_i^2")], [m("\\frac{a}{b}, \\sqrt{x}, x_i^2")], [t("Cálculo")]],
          [[c("\\pi_{nome}(R \\bowtie S)")], [m("\\pi_{nome}(R \\bowtie S)")], [t("Álgebra relacional")]],
          [[c("\\overline{A} \\oplus B")], [m("\\overline{A} \\oplus B")], [t("Circuitos digitais")]],
        ],
      ),

      h(1, "Código"),
      ul(
        li(t("A linguagem é detectada sozinha enquanto você escreve, inclusive Portugol, Haskell, Prolog, VHDL e Assembly MIPS.")),
        li(t("Clique no nome da linguagem, no canto do bloco, para escolher outra. “Automático” volta à detecção.")),
        li(t("Na exportação, o código sai com as mesmas cores.")),
      ),

      h(1, "Desenhos"),
      ul(
        li(b("/desenho"), t(" abre um quadro livre. Na "), b("Biblioteca"), t(", à direita, há formas prontas de Computação: estados de autômato, máquina de Turing, entidades ER e tabelas, UML, portas lógicas, flip-flops, ULA, pilha, fila e árvore.")),
        li(t("Arraste as formas para o quadro, ligue com setas e clique em "), b("Concluir"), t(". O desenho aparece na página.")),
        li(t("Dê dois cliques num desenho para voltar a editar.")),
        li(t("Em "), b("Configurações"), t(" você escolhe o traço: limpo ou à mão.")),
      ),

      h(1, "Diagramas por código"),
      p(t("Descreva o diagrama em texto e a Lousa desenha. Clique em "), b("Editar código"), t(" para alterar e em "), b("Concluir"), t(" para fechar. Modelos prontos:")),
      ul(...Object.values(DIAGRAM_TEMPLATES).map((d) => li(t(d.name), t(d.engine === "graphviz" ? " — Graphviz" : " — Mermaid", [{ type: "italic" }])))),

      h(1, "Caixas de estudo"),
      p(t("Destacam o papel de cada trecho, como num livro-texto: "), ...Object.values(CALLOUT_LABELS).flatMap((l, i, all) => [b(l), t(i < all.length - 1 ? ", " : ".")])),
      p(t("Troque o tipo de uma caixa pelo seletor no canto dela.")),

      h(1, "Páginas"),
      ul(
        li(t("O "), b("+"), t(" ao lado de uma página cria uma subpágina. Arraste as páginas na barra lateral para reorganizar.")),
        li(t("O menu "), b("⋯"), t(" de cada página tem "), b("Renomear"), t(" e "), b("Mover para a lixeira"), t(".")),
        li(t("Clique no emoji acima do título para trocar o ícone da página.")),
        li(c("[["), t(" liga páginas entre si. O link mostra sempre o título atual.")),
        li(k("⌘K"), t(" procura no título e no texto de todas as páginas, sem ligar para acentos.")),
      ),

      h(1, "Exportar"),
      ul(
        li(b("PDF"), t(" ("), k("⌘P"), t("): abre a janela de impressão; escolha "), b("Salvar como PDF"), t(". O texto continua selecionável.")),
        li(b("HTML"), t(": um arquivo único que abre em qualquer navegador, mesmo sem internet.")),
        li(b("Markdown"), t(": fórmulas em "), c("$…$"), t(" e desenhos como imagens SVG numa pasta ao lado.")),
      ),

      h(1, "Cronômetro pomodoro"),
      p(t("O relógio no alto da janela acompanha você em qualquer página. Estude em blocos de foco com pausas curtas entre eles e uma pausa longa a cada quatro focos.")),
      ul(
        li(t("Clique no relógio para abrir o cronômetro e em "), b("Começar"), t(". Ou aperte "), k("⌘⇧P"), t(" sem tirar as mãos do teclado.")),
        li(t("Ao fim de cada etapa toca um som suave (sino, kalimba ou tigela tibetana) e aparece um aviso para começar a próxima.")),
        li(t("As abas "), b("Foco"), t(", "), b("Pausa curta"), t(" e "), b("Pausa longa"), t(" trocam de etapa. "), b("Recomeçar"), t(" volta o tempo; "), b("Pular"), t(" passa para a próxima.")),
        li(t("Em "), b("Ajustes"), t(": duração de cada etapa (padrão 25, 5 e 15 min), som, volume e a opção de emendar a próxima etapa sozinho.")),
      ),

      h(1, "Aparência e arquivos"),
      ul(
        li(t("O botão de sol ou lua, no alto, alterna entre modo claro e escuro ("), k("⌘⇧L"), t(").")),
        li(b("Configurações"), t(" (canto inferior esquerdo): tema, tamanho e fonte do texto, largura da página e estilo dos desenhos.")),
        li(t("Suas notas ficam na pasta "), c("Documentos/Lousa"), t(", um arquivo por página. Em Configurações dá para abrir essa pasta no "), t(fileManagerName), t(" ou escolher outra.")),
        li(t("Páginas apagadas vão para a pasta "), c(".trash"), t(" dentro dela.")),
      ),
    ],
  };
}

/** Texto corrido da página, usado pela busca. */
export function plainText(node: JSONContent): string {
  if (node.text) return node.text;
  if (node.type === "inlineMath" || node.type === "blockMath") return String(node.attrs?.latex ?? "");
  return (node.content ?? []).map(plainText).join(node.type === "doc" || node.type === "tableRow" ? "\n" : " ");
}

/** Cria a página do guia na raiz. */
export async function createGuidePage(): Promise<PageMeta> {
  const meta = await api.createPage(null, GUIDE_TITLE);
  const content = buildGuide();
  return api.savePage({ id: meta.id, title: GUIDE_TITLE, icon: GUIDE_ICON, content, text: plainText(content) });
}

/** Abre o guia; se ele foi apagado, cria de novo. */
export async function openGuide(): Promise<void> {
  const { pages, select } = useApp.getState();
  const found = findGuide(pages);
  if (found) return select(found.id);
  const meta = await createGuidePage();
  useApp.setState((s) => ({ pages: [...s.pages, meta] }));
  select(meta.id);
}

/** Acha o guia pelo título (ignorando acentos e maiúsculas). */
export function findGuide(pages: PageMeta[]): PageMeta | undefined {
  const want = normalize(GUIDE_TITLE);
  return pages.find((pg) => normalize(pg.title) === want);
}
