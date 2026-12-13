import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { useEditorUi } from "../editorUi";
import { clampTableSize, TABLE_LIMITS } from "./tableSize";

const GRID_ROWS = 8;
const GRID_COLS = 10;

/** "Nova tabela": passe o mouse na grade ou digite linhas e colunas — sem limite de 3 × 3. */
export function TableSizeDialog() {
  const req = useEditorUi((s) => s.tableSize);
  const [rows, setRows] = useState("3");
  const [cols, setCols] = useState("3");
  const [header, setHeader] = useState(true);
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);

  useEffect(() => {
    if (!req) return;
    setRows("3");
    setCols("3");
    setHeader(true);
    setHover(null);
  }, [req]);

  if (!req) return null;
  const typed = clampTableSize({ rows: Number(rows), cols: Number(cols) });
  const shown = hover ?? { r: typed.rows, c: typed.cols };
  const create = (r: number, c: number) => req.resolve({ ...clampTableSize({ rows: r, cols: c }), header });

  return (
    <Dialog.Root open onOpenChange={(o) => !o && req.resolve(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog table-size-dialog" aria-describedby="table-size-help" onCloseAutoFocus={(e) => e.preventDefault()}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create(typed.rows, typed.cols);
            }}
          >
            <Dialog.Title className="dialog-title">Nova tabela</Dialog.Title>
            <div className="table-picker" onMouseLeave={() => setHover(null)} aria-hidden="true">
              {Array.from({ length: GRID_ROWS }, (_, r) => (
                <div className="table-picker-row" key={r}>
                  {Array.from({ length: GRID_COLS }, (_, c) => (
                    <button
                      key={c}
                      type="button"
                      tabIndex={-1}
                      className={"table-picker-cell" + (r < shown.r && c < shown.c ? " is-on" : "")}
                      onMouseEnter={() => setHover({ r: r + 1, c: c + 1 })}
                      onClick={() => create(r + 1, c + 1)}
                    />
                  ))}
                </div>
              ))}
            </div>
            <p className="table-picker-size">
              <b>{shown.r}</b> {shown.r === 1 ? "linha" : "linhas"} × <b>{shown.c}</b> {shown.c === 1 ? "coluna" : "colunas"}
            </p>
            <div className="table-size-fields">
              <label>
                <span>Linhas</span>
                <input className="text-input" type="number" min={1} max={TABLE_LIMITS.rows} value={rows} autoFocus onFocus={(e) => e.currentTarget.select()} onChange={(e) => setRows(e.target.value)} />
              </label>
              <span className="table-size-times" aria-hidden="true">×</span>
              <label>
                <span>Colunas</span>
                <input className="text-input" type="number" min={1} max={TABLE_LIMITS.cols} value={cols} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setCols(e.target.value)} />
              </label>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={header} onChange={(e) => setHeader(e.target.checked)} />
              Primeira linha como cabeçalho
            </label>
            <p id="table-size-help" className="muted small">
              Ela cresce depois quando você quiser: Tab na última célula cria outra linha, e a barra que aparece sobre a tabela
              adiciona linhas e colunas em qualquer lugar. Atalho: digite <code>/6x4</code> para criar 6 linhas e 4 colunas direto.
            </p>
            <footer className="dialog-footer">
              <span className="spacer" />
              <button type="button" className="btn" onClick={() => req.resolve(null)}>Cancelar</button>
              <button type="submit" className="btn primary">Criar tabela</button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
