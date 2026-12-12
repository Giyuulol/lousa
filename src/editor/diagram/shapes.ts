/**
 * Formas de Ciência da Computação para o Excalidraw, descritas como "esqueletos"
 * (convertidos depois por `convertToExcalidrawElements`). Inclui autômatos, ER, UML,
 * fluxogramas, estruturas de dados, portas lógicas, arquitetura, redes e redes de Petri.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Skel = Record<string, any>;

export interface ShapeStyle {
  roughness: number;
  fontFamily: number;
}

let style: ShapeStyle = { roughness: 0, fontFamily: 6 };
export const setShapeStyle = (s: ShapeStyle) => (style = s);

let seq = 0;
const uid = (p: string) => `${p}-${++seq}-${Math.random().toString(36).slice(2, 7)}`;

const base = () => ({ strokeColor: "#1e1e1e", backgroundColor: "transparent", strokeWidth: 2, roughness: style.roughness });
const lbl = (text: string, size = 18) => ({ text, fontSize: size, fontFamily: style.fontFamily });

export const rect = (x: number, y: number, w: number, h: number, text?: string, extra: Skel = {}): Skel => ({
  type: "rectangle", x, y, width: w, height: h, ...base(), ...(text ? { label: lbl(text) } : {}), ...extra,
});
export const ellipse = (x: number, y: number, w: number, h: number, text?: string, extra: Skel = {}): Skel => ({
  type: "ellipse", x, y, width: w, height: h, ...base(), ...(text ? { label: lbl(text) } : {}), ...extra,
});
export const diamond = (x: number, y: number, w: number, h: number, text?: string, extra: Skel = {}): Skel => ({
  type: "diamond", x, y, width: w, height: h, ...base(), ...(text ? { label: lbl(text, 16) } : {}), ...extra,
});
export const text = (x: number, y: number, t: string, size = 18, extra: Skel = {}): Skel => ({
  type: "text", x, y, text: t, fontSize: size, fontFamily: style.fontFamily, strokeColor: "#1e1e1e", ...extra,
});
export const line = (x: number, y: number, points: number[][], extra: Skel = {}): Skel => ({
  type: "line", x, y, points, ...base(), ...extra,
});
export const arrow = (x: number, y: number, points: number[][], extra: Skel = {}): Skel => ({
  type: "arrow", x, y, points, endArrowhead: "arrow", ...base(), ...extra,
});
/** Polígono fechado a partir de pontos absolutos. */
export const poly = (pts: number[][], extra: Skel = {}): Skel => {
  const [x0, y0] = pts[0];
  return line(x0, y0, [...pts.map(([x, y]) => [x - x0, y - y0]), [0, 0]], extra);
};

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 14) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
const quad = (p0: number[], c: number[], p1: number[], n = 12) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [
      (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t ** 2 * p1[0],
      (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t ** 2 * p1[1],
    ];
  });

const group = (items: Skel[]) => {
  const g = uid("g");
  return items.map((i) => ({ ...i, groupIds: [...(i.groupIds ?? []), g] }));
};

// ---------- Portas lógicas ----------
const wires = (inputs: number[], outY: number, outX: number) => [
  ...inputs.map((y) => line(-20, y, [[0, 0], [20, 0]])),
  line(outX, outY, [[0, 0], [20, 0]]),
];
const andBody = () => poly([[0, 0], [30, 0], ...arc(30, 30, 30, -Math.PI / 2, Math.PI / 2).slice(1), [0, 60]]);
const orBody = (dx = 0) => poly([
  [dx, 0], ...quad([dx, 0], [dx + 40, 0], [dx + 64, 30]).slice(1), ...quad([dx + 64, 30], [dx + 40, 60], [dx, 60]).slice(1),
  ...quad([dx, 60], [dx + 14, 30], [dx, 0]).slice(1, -1),
]);
const bubble = (x: number, y: number) => ellipse(x, y - 5, 10, 10);
const label = (t: string) => text(14, 68, t, 12, { strokeColor: "#868e96" });

const gate = (name: string, parts: Skel[]) => ({ name, elements: group(parts) });

export const LOGIC_GATES = [
  gate("Porta AND", [andBody(), ...wires([15, 45], 30, 60), label("AND")]),
  gate("Porta OR", [orBody(), ...wires([15, 45], 30, 64).map((w, i) => (i < 2 ? { ...w, points: [[0, 0], [24, 0]] } : w)), label("OR")]),
  gate("Porta NOT", [poly([[0, 0], [0, 50], [44, 25]]), bubble(44, 25), line(-20, 25, [[0, 0], [20, 0]]), line(54, 25, [[0, 0], [20, 0]]), text(6, 56, "NOT", 12, { strokeColor: "#868e96" })]),
  gate("Porta NAND", [andBody(), bubble(60, 30), ...wires([15, 45], 30, 70), label("NAND")]),
  gate("Porta NOR", [orBody(), bubble(64, 30), ...wires([15, 45], 30, 74).map((w, i) => (i < 2 ? { ...w, points: [[0, 0], [24, 0]] } : w)), label("NOR")]),
  gate("Porta XOR", [orBody(8), line(0, 0, quad([0, 0], [14, 30], [0, 60]).map(([x, y]) => [x, y])), ...wires([15, 45], 30, 72).map((w, i) => (i < 2 ? { ...w, points: [[0, 0], [24, 0]] } : w)), label("XOR")]),
  gate("Porta XNOR", [orBody(8), line(0, 0, quad([0, 0], [14, 30], [0, 60])), bubble(72, 30), ...wires([15, 45], 30, 82).map((w, i) => (i < 2 ? { ...w, points: [[0, 0], [24, 0]] } : w)), label("XNOR")]),
  gate("Buffer", [poly([[0, 0], [0, 50], [44, 25]]), line(-20, 25, [[0, 0], [20, 0]]), line(44, 25, [[0, 0], [20, 0]])]),
  gate("Multiplexador 2:1", [poly([[0, 0], [44, 18], [44, 72], [0, 90]]), text(6, 18, "0", 14), text(6, 58, "1", 14), text(18, 88, "S", 14),
    line(-20, 25, [[0, 0], [20, 0]]), line(-20, 65, [[0, 0], [20, 0]]), line(22, 81, [[0, 0], [0, 24]]), line(44, 45, [[0, 0], [20, 0]])]),
  gate("Decodificador 2:4", [rect(0, 0, 80, 110, "DEC\n2:4"), ...[25, 75].map((y) => line(-20, y, [[0, 0], [20, 0]])), ...[15, 40, 65, 90].map((y) => line(80, y, [[0, 0], [20, 0]]))]),
  gate("Flip-flop D", [rect(0, 0, 90, 110), text(8, 18, "D", 18), text(64, 18, "Q", 18), text(64, 76, "Q̅", 18), poly([[0, 80], [12, 88], [0, 96]]),
    line(-20, 30, [[0, 0], [20, 0]]), line(-20, 88, [[0, 0], [20, 0]]), line(90, 30, [[0, 0], [20, 0]]), line(90, 88, [[0, 0], [20, 0]]), text(-46, 78, "CLK", 12)]),
  gate("Flip-flop JK", [rect(0, 0, 90, 120), text(8, 14, "J", 18), text(8, 90, "K", 18), text(64, 14, "Q", 18), text(64, 90, "Q̅", 18), poly([[0, 52], [12, 60], [0, 68]]),
    line(-20, 26, [[0, 0], [20, 0]]), line(-20, 60, [[0, 0], [20, 0]]), line(-20, 100, [[0, 0], [20, 0]]), line(90, 26, [[0, 0], [20, 0]]), line(90, 100, [[0, 0], [20, 0]])]),
  gate("Somador completo", [rect(0, 0, 90, 100, "Σ"), text(-30, 12, "A", 14), text(-30, 42, "B", 14), text(-34, 72, "Cin", 14), text(98, 22, "S", 14), text(98, 62, "Cout", 14),
    ...[20, 50, 80].map((y) => line(-20, y, [[0, 0], [20, 0]])), line(90, 30, [[0, 0], [20, 0]]), line(90, 70, [[0, 0], [20, 0]])]),
  gate("ULA", [poly([[0, 0], [70, 30], [70, 90], [0, 120], [0, 74], [16, 60], [0, 46]]), text(30, 52, "ULA", 16), line(-24, 22, [[0, 0], [24, 0]]), line(-24, 98, [[0, 0], [24, 0]]), line(70, 60, [[0, 0], [24, 0]])]),
  gate("Registrador", [rect(0, 0, 120, 50, "Registrador"), poly([[52, 50], [60, 40], [68, 50]])]),
];

// ---------- Biblioteca completa ----------
export interface ShapeItem {
  name: string;
  elements: Skel[];
}

const item = (name: string, parts: Skel[]): ShapeItem => ({ name, elements: group(parts) });

function automata(): ShapeItem[] {
  return [
    item("Estado", [ellipse(0, 0, 70, 70, "q0")]),
    item("Estado de aceitação", [ellipse(0, 0, 76, 76), ellipse(7, 7, 62, 62, "qf")]),
    item("Estado inicial", [arrow(-60, 35, [[0, 0], [56, 0]]), ellipse(0, 0, 70, 70, "q0")]),
    item("Transição", [arrow(0, 0, [[0, 0], [140, 0]], { label: lbl("a", 16) })]),
    item("Transição curva", [arrow(0, 0, [[0, 0], [70, -40], [140, 0]], { roundness: { type: 2 }, label: lbl("a, b", 16) })]),
    item("Laço (auto-transição)", [ellipse(0, 40, 70, 70, "q1"), arrow(22, 44, [[0, 0], [-14, -40], [40, -40], [26, 0]], { roundness: { type: 2 } }), text(28, -12, "a", 16)]),
    item("Fita da Máquina de Turing", [
      ...["⊔", "a", "b", "b", "a", "⊔", "…"].map((s, i) => rect(i * 44, 40, 44, 44, s)),
      arrow(66, 0, [[0, 0], [0, 36]]), text(56, -26, "q0", 16),
    ]),
    item("Pilha (autômato de pilha)", [rect(0, 0, 70, 36, "A"), rect(0, 36, 70, 36, "A"), rect(0, 72, 70, 36, "Z₀"), arrow(110, 18, [[0, 0], [-36, 0]]), text(116, 8, "topo", 14)]),
  ];
}

function er(): ShapeItem[] {
  return [
    item("Entidade", [rect(0, 0, 150, 60, "Entidade")]),
    item("Entidade fraca", [rect(0, 0, 160, 70), rect(6, 6, 148, 58, "Dependente")]),
    item("Relacionamento", [diamond(0, 0, 160, 90, "possui")]),
    item("Relacionamento identificador", [diamond(0, 0, 170, 100), diamond(12, 10, 146, 80, "tem")]),
    item("Atributo", [ellipse(0, 0, 130, 54, "atributo")]),
    item("Atributo-chave", [ellipse(0, 0, 130, 54), text(52, 15, "id", 18), line(50, 39, [[0, 0], [30, 0]], { strokeWidth: 1.5 })]),
    item("Atributo multivalorado", [ellipse(0, 0, 140, 60), ellipse(6, 6, 128, 48, "telefones")]),
    item("Atributo derivado", [ellipse(0, 0, 130, 54, "idade", { strokeStyle: "dashed" })]),
    item("Cardinalidade 1:N", [line(0, 0, [[0, 0], [180, 0]]), text(8, -26, "1", 18), text(160, -26, "N", 18)]),
    item("Tabela (modelo relacional)", [
      rect(0, 0, 220, 38, "aluno", { backgroundColor: "#d0ebff", fillStyle: "solid" }),
      rect(0, 38, 220, 104),
      text(12, 50, "🔑 id          INT  PK\n    nome      VARCHAR(80)\n    curso_id  INT  FK", 16, { fontFamily: 3 }),
    ]),
    item("Relação 1:N (pé de galinha)", [arrow(0, 0, [[0, 0], [180, 0]], { startArrowhead: "crowfoot_one", endArrowhead: "crowfoot_many" })]),
    item("Relação 0..N (pé de galinha)", [arrow(0, 0, [[0, 0], [180, 0]], { startArrowhead: "crowfoot_one", endArrowhead: "crowfoot_one_or_many" })]),
  ];
}

function uml(): ShapeItem[] {
  return [
    item("Classe (UML)", [
      rect(0, 0, 200, 40, "Classe", { backgroundColor: "#fff3bf", fillStyle: "solid" }),
      rect(0, 40, 200, 60), text(10, 50, "- atributo: Tipo\n- outro: int", 16),
      rect(0, 100, 200, 50), text(10, 110, "+ metodo(): void", 16),
    ]),
    item("Interface (UML)", [rect(0, 0, 200, 56), text(46, 6, "«interface»", 14), text(60, 26, "Comparável", 18), rect(0, 56, 200, 44), text(10, 66, "+ comparar(o): int", 16)]),
    item("Ator (UML)", [ellipse(15, 0, 30, 30), line(30, 30, [[0, 0], [0, 40]]), line(5, 45, [[0, 0], [50, 0]]), line(30, 70, [[0, 0], [-22, 32]]), line(30, 70, [[0, 0], [22, 32]]), text(12, 108, "Ator", 16)]),
    item("Caso de uso (UML)", [ellipse(0, 0, 170, 64, "Matricular")]),
    item("Herança / generalização", [arrow(0, 0, [[0, 0], [150, 0]], { endArrowhead: "triangle_outline" })]),
    item("Implementação", [arrow(0, 0, [[0, 0], [150, 0]], { endArrowhead: "triangle_outline", strokeStyle: "dashed" })]),
    item("Composição", [arrow(0, 0, [[0, 0], [150, 0]], { startArrowhead: "diamond", endArrowhead: null })]),
    item("Agregação", [arrow(0, 0, [[0, 0], [150, 0]], { startArrowhead: "diamond_outline", endArrowhead: null })]),
    item("Dependência", [arrow(0, 0, [[0, 0], [150, 0]], { strokeStyle: "dashed" })]),
    item("Nota", [rect(0, 0, 170, 80, "Nota", { backgroundColor: "#fff9db", fillStyle: "solid" })]),
  ];
}

function flow(): ShapeItem[] {
  return [
    item("Início / fim", [rect(0, 0, 150, 54, "Início", { roundness: { type: 3 } })]),
    item("Processo", [rect(0, 0, 160, 64, "Processo")]),
    item("Decisão", [diamond(0, 0, 170, 100, "condição?")]),
    item("Entrada / saída", [poly([[24, 0], [184, 0], [160, 64], [0, 64]]), text(56, 20, "ler x", 18)]),
    item("Sub-rotina", [rect(0, 0, 170, 64, "sub-rotina"), line(14, 0, [[0, 0], [0, 64]]), line(156, 0, [[0, 0], [0, 64]])]),
    item("Conector", [ellipse(0, 0, 36, 36, "A")]),
    item("Fluxo", [arrow(0, 0, [[0, 0], [0, 80]])]),
  ];
}

function dataStructures(): ShapeItem[] {
  return [
    item("Vetor (array)", [
      ...[7, 3, 9, 1, 5, 8].map((v, i) => rect(i * 48, 0, 48, 48, String(v))),
      ...[0, 1, 2, 3, 4, 5].map((i) => text(i * 48 + 19, 54, String(i), 14, { strokeColor: "#868e96" })),
    ]),
    item("Nó de lista encadeada", [rect(0, 0, 64, 44, "dado"), rect(64, 0, 34, 44, "•"), arrow(82, 22, [[0, 0], [70, 0]])]),
    item("Lista duplamente encadeada", [rect(0, 0, 30, 44, "•"), rect(30, 0, 60, 44, "dado"), rect(90, 0, 30, 44, "•"), arrow(105, 14, [[0, 0], [60, 0]]), arrow(15, 30, [[0, 0], [-60, 0]])]),
    item("Árvore binária", [
      ellipse(80, 0, 50, 50, "8"), ellipse(10, 90, 50, 50, "3"), ellipse(150, 90, 50, 50, "10"),
      line(90, 44, [[0, 0], [-46, 50]]), line(120, 44, [[0, 0], [46, 50]]),
    ]),
    item("Pilha", [rect(0, 0, 90, 36, "3"), rect(0, 36, 90, 36, "7"), rect(0, 72, 90, 36, "1"), text(100, 8, "← topo", 14)]),
    item("Fila", [...["4", "2", "9", "6"].map((v, i) => rect(i * 50, 0, 50, 44, v)), text(0, 52, "frente", 14), text(160, 52, "fim", 14)]),
    item("Tabela hash", [
      ...[0, 1, 2, 3].map((i) => rect(0, i * 40, 44, 40, String(i))),
      rect(90, 40, 60, 40, "k₁"), arrow(44, 60, [[0, 0], [44, 0]]), rect(190, 40, 60, 40, "k₂"), arrow(150, 60, [[0, 0], [38, 0]]),
      rect(90, 120, 60, 40, "k₃"), arrow(44, 140, [[0, 0], [44, 0]]),
    ]),
    item("Grafo (vértices e arestas)", [
      ellipse(0, 40, 46, 46, "A"), ellipse(120, 0, 46, 46, "B"), ellipse(120, 100, 46, 46, "C"),
      line(44, 54, [[0, 0], [78, -28]]), line(44, 72, [[0, 0], [78, 44]]), line(143, 46, [[0, 0], [0, 54]]),
    ]),
    item("Matriz", [...[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => rect(c * 44, r * 44, 44, 44, String(r * 3 + c))))]),
  ];
}

function architecture(): ShapeItem[] {
  return [
    item("Pipeline (5 estágios)", [
      ...["IF", "ID", "EX", "MEM", "WB"].map((s, i) => rect(i * 100, 0, 70, 50, s, { backgroundColor: "#e7f5ff", fillStyle: "solid" })),
      ...[0, 1, 2, 3].map((i) => arrow(i * 100 + 70, 25, [[0, 0], [30, 0]])),
    ]),
    item("Memória", [rect(0, 0, 110, 160, "Memória"), ...[1, 2, 3].map((i) => line(0, i * 40, [[0, 0], [110, 0]], { strokeWidth: 1 }))]),
    item("Barramento", [line(0, 0, [[0, 0], [360, 0]], { strokeWidth: 6 }), text(150, 8, "barramento", 14)]),
    item("CPU (diagrama de blocos)", [
      rect(0, 0, 260, 180, "", { strokeStyle: "dashed" }), text(10, 6, "CPU", 16),
      rect(20, 40, 100, 50, "UC"), rect(140, 40, 100, 50, "ULA"), rect(20, 110, 220, 50, "Registradores"),
    ]),
    item("Cache", [rect(0, 0, 120, 60, "Cache L1", { backgroundColor: "#ebfbee", fillStyle: "solid" })]),
    item("Processo (SO)", [ellipse(0, 0, 120, 60, "P1")]),
    item("Thread", [line(0, 0, quad([0, 0], [20, 30], [0, 60]).concat(quad([0, 60], [-20, 90], [0, 120]).slice(1)), { strokeWidth: 2 }), text(10, 50, "T1", 14)]),
  ];
}

function network(): ShapeItem[] {
  const cloud = poly([
    ...arc(40, 50, 30, Math.PI * 0.6, Math.PI * 1.45, 8), ...arc(80, 30, 34, Math.PI * 1.15, Math.PI * 1.9, 8),
    ...arc(125, 48, 28, Math.PI * 1.45, Math.PI * 2.4, 8), ...arc(80, 70, 38, Math.PI * 0.15, Math.PI * 0.85, 8),
  ]);
  return [
    item("Computador", [rect(0, 0, 90, 60), rect(35, 60, 20, 14), line(20, 74, [[0, 0], [50, 0]]), text(28, 20, "PC", 16)]),
    item("Servidor", [rect(0, 0, 70, 110), ...[1, 2, 3].map((i) => line(10, i * 25, [[0, 0], [50, 0]], { strokeWidth: 1.5 })), text(4, 116, "Servidor", 14)]),
    item("Roteador", [ellipse(0, 0, 80, 50, "R")]),
    item("Switch", [rect(0, 0, 110, 40, "Switch")]),
    item("Internet (nuvem)", [cloud, text(44, 40, "Internet", 16)]),
    item("Firewall", [rect(0, 0, 90, 60, "Firewall", { backgroundColor: "#ffe3e3", fillStyle: "solid" })]),
  ];
}

function petri(): ShapeItem[] {
  return [
    item("Lugar (rede de Petri)", [ellipse(0, 0, 54, 54)]),
    item("Lugar com ficha", [ellipse(0, 0, 54, 54), ellipse(21, 21, 12, 12, undefined, { backgroundColor: "#1e1e1e", fillStyle: "solid" })]),
    item("Transição (rede de Petri)", [rect(0, 0, 14, 64, undefined, { backgroundColor: "#1e1e1e", fillStyle: "solid" })]),
    item("Arco", [arrow(0, 0, [[0, 0], [100, 0]])]),
  ];
}

export interface ShapeSection {
  title: string;
  items: ShapeItem[];
}

export function shapeSections(): ShapeSection[] {
  return [
    { title: "Autômatos e Máquina de Turing", items: automata() },
    { title: "Banco de dados (ER e relacional)", items: er() },
    { title: "UML", items: uml() },
    { title: "Fluxograma", items: flow() },
    { title: "Estruturas de dados", items: dataStructures() },
    { title: "Lógica digital", items: LOGIC_GATES.map((g) => ({ name: g.name, elements: g.elements })) },
    { title: "Arquitetura e SO", items: architecture() },
    { title: "Redes", items: network() },
    { title: "Redes de Petri", items: petri() },
  ];
}

// ---------- Modelos de desenho completos ----------
export const DRAWING_TEMPLATES: Record<string, { name: string; build: () => Skel[] }> = {
  automato: {
    name: "Autômato finito (exemplo)",
    build: () => {
      const q0 = { ...ellipse(80, 60, 70, 70, "q0"), id: "q0" };
      const q1 = { ...ellipse(280, 60, 70, 70, "q1"), id: "q1" };
      const q2o = { ...ellipse(477, 57, 76, 76), id: "q2o" };
      const q2 = { ...ellipse(484, 64, 62, 62, "q2"), id: "q2" };
      return [
        arrow(10, 95, [[0, 0], [66, 0]]),
        q0, q1, q2o, q2,
        arrow(150, 95, [[0, 0], [130, 0]], { start: { id: "q0" }, end: { id: "q1" }, label: lbl("a", 16) }),
        arrow(350, 95, [[0, 0], [127, 0]], { start: { id: "q1" }, end: { id: "q2o" }, label: lbl("b", 16) }),
        arrow(302, 64, [[0, 0], [-14, -44], [40, -44], [26, 0]], { roundness: { type: 2 } }), text(308, 0, "a", 16),
        arrow(500, 135, [[0, 0], [-200, 70], [-385, 0]], { roundness: { type: 2 }, label: lbl("a, b", 16) }),
      ];
    },
  },
  er: {
    name: "Diagrama ER (exemplo)",
    build: () => [
      { ...rect(0, 80, 150, 60, "Aluno"), id: "aluno" },
      { ...diamond(230, 65, 160, 90, "cursa"), id: "cursa" },
      { ...rect(470, 80, 150, 60, "Disciplina"), id: "disc" },
      arrow(150, 110, [[0, 0], [80, 0]], { start: { id: "aluno" }, end: { id: "cursa" }, endArrowhead: null, label: lbl("N", 16) }),
      arrow(390, 110, [[0, 0], [80, 0]], { start: { id: "cursa" }, end: { id: "disc" }, endArrowhead: null, label: lbl("M", 16) }),
      ellipse(-20, -10, 110, 48), text(22, 3, "ra", 18), line(20, 27, [[0, 0], [26, 0]], { strokeWidth: 1.5 }),
      ellipse(100, -10, 110, 48, "nome"), line(45, 38, [[0, 0], [20, 42]]), line(150, 38, [[0, 0], [-40, 42]]),
      ellipse(470, -10, 120, 48), text(510, 3, "código", 18), line(505, 27, [[0, 0], [52, 0]], { strokeWidth: 1.5 }),
      line(530, 38, [[0, 0], [10, 42]]),
    ],
  },
  circuito: {
    name: "Meio-somador (exemplo)",
    build: () => {
      const xor = LOGIC_GATES.find((g) => g.name === "Porta XOR")!.elements.map((e: any) => ({ ...e, x: e.x + 160, y: e.y + 20 }));
      const and = LOGIC_GATES.find((g) => g.name === "Porta AND")!.elements.map((e: any) => ({ ...e, x: e.x + 160, y: e.y + 140 }));
      return [
        ...xor, ...and,
        text(20, 20, "A", 18), text(20, 80, "B", 18),
        line(40, 35, [[0, 0], [100, 0]]), line(40, 95, [[0, 0], [70, 0], [70, -30], [100, -30]]),
        line(100, 35, [[0, 0], [0, 120], [40, 120]]), line(70, 95, [[0, 0], [0, 90], [70, 90]]),
        text(270, 38, "S = A ⊕ B", 16), text(270, 158, "C = A · B", 16),
      ];
    },
  },
};
