# nOTAS — Design (aprovado em 2026-12-12)

## Intenção
App de notas para macOS, sem login, para um estudante de Ciência da Computação documentar estudos.
Um único lugar que junta Notion/Obsidian (páginas, blocos, links) com draw.io (diagramas) e LaTeX
(matemática), evitando alternar entre ferramentas.

## Objetivos
- Páginas em árvore (subpáginas), editor em blocos com menu `/`, arrastar blocos, busca rápida (⌘K).
- Matemática: qualquer símbolo. Fórmula inline (`$…$`) e em bloco (`$$`), editor visual com teclado
  virtual, paleta de símbolos organizada pelas disciplinas da grade (ICMC-USP BCC 2026).
- Blocos de código com destaque de sintaxe e detecção automática da linguagem (com override manual).
- Desenhos na mesma página: quadro branco com biblioteca de formas de CC (autômatos, ER, UML,
  fluxograma, portas lógicas, arquitetura) + diagramas por código (Mermaid, Graphviz).
- Exportar HTML (arquivo único), Markdown (+ SVGs) e PDF com texto real (selecionável/editável).
- Fontes legíveis e didáticas (Atkinson Hyperlegible Next / Mono), tema claro/escuro, tamanho ajustável.

## Não-objetivos
Sincronização em nuvem, colaboração em tempo real, login, app mobile.

## Anti-objetivos
- Componentes de UI feitos do zero quando há biblioteca gratuita.
- Dependência de internet em tempo de execução (tudo empacotado offline).
- Perder notas: salvamento automático, escrita atômica, lixeira em vez de apagar.

## Restrições
- macOS (Apple Silicon), app escrito em Rust; bibliotecas gratuitas/licença permissiva.

## Abordagens consideradas
1. **Rust puro (egui/iced/gpui)** — 100% Rust, mas não há editor rico com KaTeX/código/diagramas; exigiria
   construir componentes do zero (vetado pelo usuário).
2. **Electron** — ecossistema web completo, mas não é Rust e pesa ~150 MB.
3. **Tauri 2 (escolhida)** — núcleo em Rust (arquivos, busca, exportação, impressão PDF nativa) +
   interface com bibliotecas web maduras no WebView nativo do macOS. App pequeno, nativo.

## Decisões de implementação (calls do construtor, aprovadas no desenho)
- Front-end: React + TypeScript + Vite. Editor: TipTap v3 (ProseMirror).
- Matemática: KaTeX (renderização), MathLive (editor visual + teclado virtual).
- Código: highlight.js via lowlight; detecção = regras heurísticas + `@vscode/vscode-languagedetection`
  + fallback `highlightAuto`; linguagem custom Portugol/VisuAlg.
- Desenho: Excalidraw (MIT) com biblioteca gerada via `convertToExcalidrawElements`; Mermaid; Graphviz
  (`@hpcc-js/wasm-graphviz`).
- Armazenamento: pasta `~/Documents/nOTAS` — `workspace.json` (árvore/metadados) + `pages/<id>.json`
  (documento TipTap + texto plano para busca); lixeira em `.trash/`. Escrita atômica (tmp + rename).
- Busca: no Rust, insensível a caixa e acentos (normalização Unicode NFD).
- Exportação: HTML autocontido gerado no front (CSS e fontes KaTeX embutidas); Markdown com assets SVG
  gravados pelo Rust; PDF via impressão nativa do WebKit (texto vetorial).
- Modo navegador (sem Tauri) com armazenamento em localStorage, para testes de UI.

## Deixado ao construtor
Layout fino, atalhos, cores dos temas, conteúdo exato da paleta e da biblioteca de formas.
