import katex from "katex";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { SYMBOL_CATEGORIES, searchSymbols, type MathSymbol } from "./symbols";

const katexCache = new Map<string, string>();
function renderKatex(latex: string): string {
  let html = katexCache.get(latex);
  if (html === undefined) {
    html = katex.renderToString(latex, { throwOnError: false, strict: false, output: "html" });
    katexCache.set(latex, html);
  }
  return html;
}

interface Props {
  onPick(symbol: MathSymbol): void;
  /** Modo compacto (dentro do editor de fórmulas): sem rótulos sob os símbolos. */
  compact?: boolean;
  autoFocus?: boolean;
}

/** Paleta pesquisável de símbolos, organizada pelas disciplinas da grade. */
export function SymbolPalette({ onPick, compact, autoFocus }: Props) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState(SYMBOL_CATEGORIES[0].id);
  const category = SYMBOL_CATEGORIES.find((c) => c.id === categoryId)!;
  const list = useMemo(() => (query.trim() ? searchSymbols(query) : category.symbols), [query, category]);

  return (
    <div className={"symbol-palette" + (compact ? " is-compact" : "")}>
      <label className="symbol-search">
        <Search size={15} aria-hidden />
        <input
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: pertence, junção, teta, piso…"
          aria-label="Buscar símbolo"
        />
      </label>
      {!query.trim() && (
        <>
          <select className="symbol-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Disciplina">
            {SYMBOL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <p className="symbol-hint">{category.hint}</p>
        </>
      )}
      {list.length === 0 && <p className="symbol-empty">Nenhum símbolo encontrado.</p>}
      <div className="symbol-grid">
        {list.map((s) => (
          <button
            type="button"
            key={s.latex + s.label}
            className={"symbol-cell" + (s.latex.length > 14 ? " is-wide" : "")}
            title={`${s.label}\n${s.latex}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(s)}
          >
            <span className="symbol-render" dangerouslySetInnerHTML={{ __html: renderKatex(s.latex) }} />
            {!compact && <span className="symbol-label">{s.label}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
