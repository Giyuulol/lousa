<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" width="112" alt="Ícone da Lousa: um quadro-negro verde com a letra lambda a giz">
</p>

<h1 align="center">Lousa</h1>

<p align="center">
  Caderno de estudos para quem faz Ciência da Computação.<br>
  Fórmulas, código destacado e desenhos (autômatos, diagramas ER, circuitos) na mesma página.<br>
  Funciona offline, sem login, no <b>Windows</b> e no <b>macOS</b>.
</p>

<p align="center">
  <a href="../../releases/latest"><b>⬇ Baixar a versão mais recente</b></a>
</p>

![A Lousa no modo claro, com a página de boas-vindas aberta](docs/screenshots/claro.png)

## Instalar

Na página da [versão mais recente](../../releases/latest), em **Assets**, baixe o arquivo do seu sistema:

| Sistema | Arquivo |
|---|---|
| **Windows 10 ou 11** | `Lousa_…_x64-setup.exe` (recomendado) ou `Lousa_…_x64_pt-BR.msi` |
| **Mac com Apple Silicon** (M1, M2, M3, M4…) | `Lousa_…_aarch64.dmg` |
| **Mac com Intel** | `Lousa_…_x64.dmg` |

**Windows.** Abra o instalador. Ele não tem assinatura digital paga, então o Windows pode mostrar *"O Windows protegeu o computador"*: clique em **Mais informações → Executar assim mesmo**. A instalação é só para o seu usuário e não pede senha de administrador.

**macOS.** Abra o `.dmg` e arraste a Lousa para **Aplicativos**. Na primeira vez, clique com o botão direito no app e escolha **Abrir**. Se o macOS disser que o app "está danificado" ou não deixar abrir, rode no Terminal:

```bash
xattr -dr com.apple.quarantine /Applications/Lousa.app
```

## O que dá para fazer

- **Páginas em blocos**, como no Notion. Digite `/` em qualquer linha para inserir títulos, listas, tarefas, tabelas, imagens, blocos recolhíveis e caixas de estudo (Definição, Teorema, Lema, Prova, Exemplo, Exercício…).
- **Matemática.**
  - `$x^2$` vira fórmula na linha e `$$` abre um bloco.
  - Clicar numa fórmula abre um editor visual com teclado matemático.
  - A paleta de símbolos tem busca em português e é organizada por disciplina do curso: lógica, conjuntos, linguagens formais, complexidade, álgebra relacional, circuitos digitais, grafos e mais.
  - `/tabela-verdade` gera uma tabela-verdade a partir de uma expressão.
  - **Fórmula sugerida enquanto você digita.** Escreva `3^n`, `a^n b^n c^n`, `O(n2)`, `n <= 2^k`, `x ao quadrado` ou `raiz de 2` e a Lousa mostra a fórmula pronta (3ⁿ, aⁿbⁿcⁿ, O(n²)…). `Tab` aceita e `Esc` ignora.
- **Tabelas do tamanho que você quiser.** `/tabela` abre uma janela para escolher linhas e colunas (até 200 × 30), e `/6x4` cria na hora. Ao clicar numa célula aparece uma barra para inserir e apagar linhas e colunas, pôr cabeçalho e juntar células.
- **Corretor ortográfico em português do Brasil**, sem internet.
  - Sublinha o que não está no dicionário. O botão direito mostra sugestões e permite adicionar a palavra ao seu dicionário.
  - Põe o acento que faltou enquanto você digita (`nao` → não, `funcao` → função).
  - Código, links e fórmulas ficam de fora, e termos comuns de Computação (thread, array, deadlock…) já são aceitos.
- **Código destacado.**
  - A linguagem é detectada sozinha, inclusive Portugol/VisuAlg, Haskell, Prolog, VHDL, Verilog e Assembly MIPS.
  - São cerca de 40 linguagens.
- **Desenhos na própria página.**
  - Um quadro no estilo draw.io (Excalidraw) já vem com formas de Computação: estados de autômato, máquina de Turing, entidades ER e tabelas, UML, portas lógicas, flip-flops, ULA e pilha.
  - Também há diagramas escritos em texto (Mermaid e Graphviz) com modelos prontos.
- **Links entre páginas.** `[[` liga páginas, como no Obsidian. `Ctrl/⌘ + K` busca em todas as páginas, sem ligar para acentos.
- **Cronômetro pomodoro** no alto da janela.
  - Alterna foco e pausas.
  - No fim de cada etapa toca um som suave: sino, kalimba ou tigela tibetana.
- **Exportar** em PDF (com texto selecionável), em HTML (um arquivo só, que abre sem internet) ou em Markdown (com as fórmulas em `$…$` e os desenhos em SVG).
- **Leitura confortável.**
  - Modo claro em papel creme e modo escuro quente.
  - Fonte Atkinson Hyperlegible, feita para legibilidade.
  - Tamanho e largura do texto ajustáveis.

![A Lousa no modo escuro, com o guia de comandos aberto e o cronômetro pomodoro rodando no topo](docs/screenshots/escuro.png)

A página **Guia de comandos**, criada no primeiro uso, lista todos os comandos e atalhos. Para abrir de novo, aperte `Ctrl/⌘ + K` e digite *guia*.

## Atalhos principais

| Windows | macOS | O que faz |
|---|---|---|
| `/` | `/` | Menu de blocos |
| `Ctrl+K` | `⌘K` | Buscar páginas e ações |
| `Ctrl+N` | `⌘N` | Nova página |
| `Ctrl+Shift+S` | `⌘⇧S` | Paleta de símbolos |
| `Ctrl+M` · `Ctrl+Shift+M` | `⌘M` · `⌘⇧M` | Fórmula na linha · em bloco |
| `Ctrl+Shift+P` | `⌘⇧P` | Começar/pausar o pomodoro |
| `Ctrl+Shift+L` | `⌘⇧L` | Modo claro/escuro |
| `Tab` · `Esc` | `Tab` · `Esc` | Aceitar · ignorar a fórmula sugerida |
| `Ctrl+P` | `⌘P` | Exportar em PDF |
| `Ctrl+\` | `⌘\` | Mostrar/ocultar a barra lateral |

## Onde ficam as notas

Tudo fica no seu computador, na pasta **Documentos/Lousa**:

- um arquivo `.json` por página;
- o `workspace.json`, com a árvore de páginas;
- a pasta `.trash`, com as páginas apagadas.

Para fazer backup, copie essa pasta. Em **Configurações** dá para escolher outra pasta, por exemplo uma dentro do OneDrive, do iCloud Drive ou do Google Drive, para sincronizar entre computadores.

## Desenvolvimento

Requisitos:

- [Node.js](https://nodejs.org) 22 ou mais novo.
- [Rust](https://rustup.rs) estável.
- No macOS: Xcode Command Line Tools (`xcode-select --install`).
- No Windows: [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/), com a opção "Desenvolvimento para desktop com C++", e o WebView2, que já vem no Windows 10 e 11.

```bash
npm install
```

```bash
npm run tauri dev
```

Testes da interface e do núcleo em Rust:

```bash
npm test && (cd src-tauri && cargo test)
```

Gerar o instalador do sistema em que você está:

```bash
npm run tauri build
```

`npm run dev` abre a interface no navegador (porta 1420). As páginas ficam no `localStorage`, o que é útil para mexer no visual sem compilar o Rust.

### Publicar uma versão

1. Atualize o número da versão em `package.json`, `src-tauri/Cargo.toml` e `src-tauri/tauri.conf.json`.
2. Crie e envie a tag:

   ```bash
   git tag v1.0.1 && git push origin v1.0.1
   ```

O GitHub Actions ([release.yml](.github/workflows/release.yml)) gera os instaladores de Windows e macOS e publica a versão. A cada envio para `main`, o [ci.yml](.github/workflows/ci.yml) roda os testes nos dois sistemas.

### Como o código está organizado

| Pasta | O que tem |
|---|---|
| `src-tauri/src` | Núcleo em Rust (Tauri 2): pasta de notas com gravação atômica, busca sem acento, gravação das exportações, impressão nativa, menu do macOS |
| `src/editor` | Editor (TipTap/ProseMirror): menu `/`, fórmulas e sugestão de fórmulas, tabelas, código, desenhos, diagramas, caixas de estudo, links entre páginas |
| `src/export` | Conversão para HTML e Markdown |
| `src/pomodoro` | Cronômetro, sons (Web Audio) e painel |
| `src/spell` | Corretor ortográfico: Hunspell em WebAssembly num Web Worker, dicionário pessoal, menu de sugestões |
| `src/components` | Barra lateral, barra do topo, busca, configurações |
| `src/styles` | Temas claro e escuro, página e blocos |

## Feito com

[Tauri](https://tauri.app) ·
[React](https://react.dev) ·
[TipTap](https://tiptap.dev) ·
[KaTeX](https://katex.org) ·
[MathLive](https://cortexjs.io/mathlive) ·
[highlight.js](https://highlightjs.org) ·
[VS Code Language Detection](https://github.com/microsoft/vscode-languagedetection) ·
[Excalidraw](https://excalidraw.com) ·
[Mermaid](https://mermaid.js.org) ·
[Graphviz (hpcc-js/wasm)](https://github.com/hpcc-systems/hpcc-js-wasm) ·
[Radix UI](https://www.radix-ui.com) ·
[cmdk](https://cmdk.paco.me) ·
[Lucide](https://lucide.dev) ·
[Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) ·
[hunspell-asm](https://github.com/kwonoj/hunspell-asm)

O corretor usa o dicionário **VERO** de português do Brasil (projeto VERO/LibreOffice, distribuído pelo pacote [dictionary-pt](https://github.com/wooorm/dictionaries)), sob a licença LGPL-3.0 ou MPL-2.0. O texto da licença vai junto com o app, em `vendor/dict/LICENSE.txt`.

## Licença

[MIT](LICENSE).
