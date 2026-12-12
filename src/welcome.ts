import type { JSONContent } from "@tiptap/core";
import { DIAGRAM_TEMPLATES } from "./editor/diagram/renderDiagram";
import { createGuidePage } from "./guide";
import { api } from "./lib/api";
import { kbd } from "./lib/platform";

const t = (text: string, marks?: JSONContent["marks"]): JSONContent => ({ type: "text", text, ...(marks ? { marks } : {}) });
const b = (text: string) => t(text, [{ type: "bold" }]);
const c = (text: string) => t(text, [{ type: "code" }]);
const p = (...content: JSONContent[]): JSONContent => ({ type: "paragraph", content });
const h = (level: number, text: string): JSONContent => ({ type: "heading", attrs: { level }, content: [t(text)] });
const m = (latex: string): JSONContent => ({ type: "inlineMath", attrs: { latex } });
const bm = (latex: string): JSONContent => ({ type: "blockMath", attrs: { latex } });
const li = (...content: JSONContent[]): JSONContent => ({ type: "listItem", content: [p(...content)] });
const ul = (...items: JSONContent[]): JSONContent => ({ type: "bulletList", content: items });
const callout = (kind: string, ...content: JSONContent[]): JSONContent => ({ type: "callout", attrs: { kind }, content });
const code = (text: string, language: string | null = null): JSONContent => ({ type: "codeBlock", attrs: { language }, content: [t(text)] });
const task = (checked: boolean, text: string): JSONContent => ({ type: "taskItem", attrs: { checked }, content: [p(t(text))] });

const welcomeDoc = (guideId: string): JSONContent => ({
  type: "doc",
  content: [
    p(t("Este é o seu caderno de estudos. Tudo fica salvo automaticamente no seu computador, em arquivos que você controla. Esta página mostra o que dá para fazer — pode editar ou apagar à vontade.")),
    callout("dica", p(t("Digite "), b("/"), t(" em qualquer linha para abrir o menu de blocos: títulos, fórmulas, código, desenhos, diagramas, caixas de teorema e muito mais. "), b(kbd("⌘K")), t(" busca em todas as páginas. A lista completa de comandos está no "), { type: "pageLink", attrs: { id: guideId, label: "Guia de comandos" } }, t("."))),

    h(1, "Matemática"),
    p(t("Escreva "), c("$x^2$"), t(" para uma fórmula na linha, como "), m("\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}"), t(", ou "), c("$$"), t(" + espaço para um bloco. Clique numa fórmula para editar com o editor visual e o teclado matemático.")),
    bm("T(n) = 2\\,T\\!\\left(\\frac{n}{2}\\right) + \\Theta(n) \\implies T(n) \\in \\Theta(n \\log n)"),
    p(t("O botão "), b("Σ Símbolos"), t(" ("), b(kbd("⌘⇧S")), t(") abre a paleta com centenas de símbolos organizados por disciplina da grade: lógica "), m("\\forall x\\, \\exists y"), t(", conjuntos "), m("A \\cup B"), t(", linguagens formais "), m("\\delta: Q \\times \\Sigma \\to Q"), t(", álgebra relacional "), m("\\pi_{nome}(\\sigma_{nota > 7}(Aluno))"), t(", lógica digital "), m("\\overline{A \\cdot B} = \\overline{A} + \\overline{B}"), t(" e mais.")),
    callout("teorema", p(b("Teorema (De Morgan). "), m("\\neg(p \\land q) \\equiv \\neg p \\lor \\neg q"))),
    callout("prova", p(t("Basta comparar as tabelas-verdade dos dois lados (use "), b("/tabela-verdade"), t(" para gerar uma automaticamente)."))),

    h(1, "Código"),
    p(t("Digite "), c("```"), t(" ou use "), b("/código"), t(". A linguagem é detectada sozinha — inclusive Portugol, Haskell, Prolog, VHDL e Assembly MIPS. Você também pode escolher manualmente no canto do bloco.")),
    code(`def busca_binaria(v, x):
    lo, hi = 0, len(v) - 1
    while lo <= hi:
        meio = (lo + hi) // 2
        if v[meio] == x:
            return meio
        if v[meio] < x:
            lo = meio + 1
        else:
            hi = meio - 1
    return -1`),
    code(`algoritmo "fatorial"
var
   n, i, f: inteiro
inicio
   leia(n)
   f <- 1
   para i de 1 ate n faca
      f <- f * i
   fimpara
   escreval("Fatorial: ", f)
fimalgoritmo`),

    h(1, "Desenhos e diagramas"),
    p(t("Use "), b("/desenho"), t(" para abrir um quadro livre com formas prontas de Computação na Biblioteca: estados de autômato, máquina de Turing, entidades ER e tabelas, UML, portas lógicas, flip-flops, ULA, pilha, fila, árvore… Abaixo, um autômato pronto para editar (dê dois cliques).")),
    { type: "drawing", attrs: { scene: null, svg: "", template: "automato" } },
    p(t("Prefere descrever em texto? Use "), b("/diagrama"), t(" (Mermaid ou Graphviz). Este é um diagrama ER escrito em código:")),
    { type: "diagram", attrs: { engine: "mermaid", code: DIAGRAM_TEMPLATES.er.code, svg: "" } },

    h(1, "Organização"),
    ul(
      li(t("Crie subpáginas pelo "), b("+"), t(" na barra lateral; arraste para reorganizar.")),
      li(t("Ligue páginas com "), c("[["), t(" — ótimo para conectar conceitos.")),
      li(t("Blocos recolhíveis ("), b("/recolhível"), t(") são ótimos para esconder respostas de exercícios.")),
    ),
    { type: "taskList", content: [task(true, "Conhecer a Lousa"), task(false, "Criar uma página por disciplina"), task(false, "Exportar um resumo em PDF")] },

    h(1, "Exportar"),
    p(t("No botão "), b("Exportar"), t(", gere "), b("PDF"), t(" (com texto selecionável), "), b("HTML"), t(" (um arquivo único que abre em qualquer navegador) ou "), b("Markdown"), t(" (com fórmulas em "), c("$…$"), t(" e desenhos em SVG).")),
  ],
});

/** Cria a página de boas-vindas e o guia de comandos no primeiro uso. */
export async function seedWelcome(id: string): Promise<void> {
  const guide = await createGuidePage();
  await api.savePage({
    id,
    title: "Bem-vindo à Lousa",
    icon: "👋",
    content: welcomeDoc(guide.id),
    text: "Bem-vindo à Lousa matemática código desenhos diagramas exportar",
  });
}
