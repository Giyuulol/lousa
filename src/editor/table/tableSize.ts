/** Tamanho de uma tabela nova: linhas × colunas (como em matrizes). */
export interface TableSize {
  rows: number;
  cols: number;
}

/** Limite só da criação; depois dá para crescer à vontade (Tab na última célula, barra da tabela). */
export const TABLE_LIMITS = { rows: 200, cols: 30 } as const;

export function clampTableSize({ rows, cols }: TableSize): TableSize {
  const fit = (n: number, max: number) => Math.min(max, Math.max(1, Math.round(Number.isFinite(n) ? n : 1)));
  return { rows: fit(rows, TABLE_LIMITS.rows), cols: fit(cols, TABLE_LIMITS.cols) };
}

/** "4x3", "tabela10x6", "5×2" → { rows, cols }. */
export function parseTableSize(query: string): TableSize | null {
  const m = /^(?:tabela)?\s*(\d{1,4})\s*[x×*]\s*(\d{1,3})$/i.exec(query.trim());
  if (!m) return null;
  const rows = Number(m[1]);
  const cols = Number(m[2]);
  if (!rows || !cols) return null;
  return clampTableSize({ rows, cols });
}
