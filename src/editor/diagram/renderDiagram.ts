export type DiagramEngine = "mermaid" | "graphviz";

type MermaidApi = { render(id: string, code: string): Promise<{ svg: string }> };
let mermaidP: Promise<MermaidApi> | null = null;
let graphvizP: Promise<{ dot(code: string): string }> | null = null;

function mermaid(): Promise<MermaidApi> {
  mermaidP ??= import("mermaid").then(({ default: m }) => {
    m.initialize({
      startOnLoad: false,
      theme: "neutral",
      securityLevel: "strict",
      fontFamily: '"Atkinson Hyperlegible Next", system-ui, sans-serif',
    });
    return m as unknown as MermaidApi;
  });
  return mermaidP;
}

function graphviz() {
  graphvizP ??= import("@hpcc-js/wasm-graphviz").then(({ Graphviz }) => Graphviz.load());
  return graphvizP;
}

let counter = 0;

/** Renderiza o código do diagrama em SVG (lança erro com mensagem do motor se inválido). */
export async function renderDiagram(engine: DiagramEngine, code: string): Promise<string> {
  if (!code.trim()) return "";
  if (engine === "graphviz") {
    const gv = await graphviz();
    return gv.dot(code);
  }
  const m = await mermaid();
  const id = `mmd-${Date.now()}-${++counter}`;
  try {
    const { svg } = await m.render(id, code);
    return svg;
  } finally {
    // O Mermaid deixa um elemento temporário no DOM quando falha.
    document.getElementById(id)?.remove();
    document.getElementById("d" + id)?.remove();
  }
}

export const DIAGRAM_TEMPLATES: Record<string, { engine: DiagramEngine; name: string; code: string }> = {
  automatoDot: {
    engine: "graphviz",
    name: "Autômato (Graphviz)",
    code: `digraph AFD {
  rankdir=LR;
  node [fontname="Helvetica"];
  edge [fontname="Helvetica"];
  inicio [shape=point];
  q2 [shape=doublecircle];
  node [shape=circle];
  inicio -> q0;
  q0 -> q1 [label="a"];
  q1 -> q1 [label="a"];
  q1 -> q2 [label="b"];
  q2 -> q0 [label="a, b"];
}`,
  },
  grafoDot: {
    engine: "graphviz",
    name: "Grafo ponderado (Graphviz)",
    code: `graph G {
  layout=neato;
  node [shape=circle, fontname="Helvetica"];
  edge [fontname="Helvetica"];
  A -- B [label="4"];
  A -- C [label="2"];
  B -- C [label="1"];
  B -- D [label="5"];
  C -- D [label="8"];
}`,
  },
  arvoreDot: {
    engine: "graphviz",
    name: "Árvore binária (Graphviz)",
    code: `digraph Arvore {
  node [shape=circle, fontname="Helvetica"];
  8 -> 3; 8 -> 10;
  3 -> 1; 3 -> 6;
  10 -> 14;
  6 -> 4; 6 -> 7;
}`,
  },
  estados: {
    engine: "mermaid",
    name: "Máquina de estados (Mermaid)",
    code: `stateDiagram-v2
    direction LR
    [*] --> q0
    q0 --> q1: a
    q1 --> q1: a
    q1 --> q2: b
    q2 --> [*]`,
  },
  processos: {
    engine: "mermaid",
    name: "Estados de um processo (SO)",
    code: `stateDiagram-v2
    direction LR
    [*] --> Novo
    Novo --> Pronto: admitido
    Pronto --> Executando: escalonado
    Executando --> Pronto: interrupção
    Executando --> Bloqueado: espera E/S
    Bloqueado --> Pronto: E/S concluída
    Executando --> Terminado: exit
    Terminado --> [*]`,
  },
  er: {
    engine: "mermaid",
    name: "Diagrama ER (Mermaid)",
    code: `erDiagram
    ALUNO ||--o{ MATRICULA : faz
    DISCIPLINA ||--o{ MATRICULA : recebe
    ALUNO {
        int ra PK
        string nome
    }
    DISCIPLINA {
        string codigo PK
        string nome
        int creditos
    }
    MATRICULA {
        int ra FK
        string codigo FK
        float nota
    }`,
  },
  classes: {
    engine: "mermaid",
    name: "Diagrama de classes (UML)",
    code: `classDiagram
    class Forma {
        <<abstract>>
        +area() double
    }
    class Circulo {
        -double raio
        +area() double
    }
    class Retangulo {
        -double largura
        -double altura
        +area() double
    }
    Forma <|-- Circulo
    Forma <|-- Retangulo`,
  },
  fluxograma: {
    engine: "mermaid",
    name: "Fluxograma",
    code: `flowchart TD
    A([Início]) --> B[/Ler n/]
    B --> C{n > 1?}
    C -- Sim --> D[n ← n - 1]
    D --> C
    C -- Não --> E[/Escrever n/]
    E --> F([Fim])`,
  },
  sequencia: {
    engine: "mermaid",
    name: "Diagrama de sequência (TCP)",
    code: `sequenceDiagram
    participant C as Cliente
    participant S as Servidor
    C->>S: SYN
    S-->>C: SYN-ACK
    C->>S: ACK
    Note over C,S: Conexão estabelecida`,
  },
  gantt: {
    engine: "mermaid",
    name: "Escalonamento (Gantt)",
    code: `gantt
    title Round-Robin (quantum = 2)
    dateFormat X
    axisFormat %s
    section CPU
    P1 :0, 2
    P2 :2, 4
    P3 :4, 6
    P1 :6, 8`,
  },
};
