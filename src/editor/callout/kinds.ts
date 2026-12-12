export type CalloutKind =
  | "definicao" | "teorema" | "lema" | "corolario" | "prova" | "exemplo" | "observacao" | "atencao" | "dica" | "exercicio";

export const CALLOUT_LABELS: Record<CalloutKind, string> = {
  definicao: "Definição",
  teorema: "Teorema",
  lema: "Lema",
  corolario: "Corolário",
  prova: "Prova",
  exemplo: "Exemplo",
  observacao: "Observação",
  atencao: "Atenção",
  dica: "Dica",
  exercicio: "Exercício",
};

export const CALLOUT_ICONS: Record<CalloutKind, string> = {
  definicao: "📘",
  teorema: "📐",
  lema: "🔹",
  corolario: "🔸",
  prova: "✍️",
  exemplo: "🧪",
  observacao: "💬",
  atencao: "⚠️",
  dica: "💡",
  exercicio: "📝",
};

export const CALLOUT_KINDS = Object.keys(CALLOUT_LABELS) as CalloutKind[];
