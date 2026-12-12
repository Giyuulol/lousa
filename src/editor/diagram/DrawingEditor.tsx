import { Suspense, lazy, useRef, useState } from "react";
import { toast } from "sonner";
import { useApp } from "../../lib/store";
import { useEditorUi } from "../editorUi";
import type { ExcalidrawApi } from "./excalidrawKit";

const ExcalidrawCanvas = lazy(() => import("./excalidrawKit"));

/** Quadro do Excalidraw em tela cheia para editar um desenho da página. */
export function DrawingEditor({ dark }: { dark: boolean }) {
  const target = useEditorUi((s) => s.drawing);
  const editor = useEditorUi((s) => s.editor);
  const close = useEditorUi((s) => s.closeDrawing);
  const sketch = useApp((s) => s.settings.drawingStyle === "sketch");
  const apiRef = useRef<ExcalidrawApi | null>(null);
  const [busy, setBusy] = useState(false);

  if (!target) return null;

  const removeIfNew = () => {
    if (!editor || !target.isNew) return;
    const node = editor.state.doc.nodeAt(target.pos);
    if (node?.type.name === "drawing" && !node.attrs.scene) {
      editor.view.dispatch(editor.state.tr.delete(target.pos, target.pos + node.nodeSize));
    }
  };

  const finish = async () => {
    if (!editor || !apiRef.current) return close();
    setBusy(true);
    try {
      const { exportScene } = await import("./excalidrawKit");
      const result = await exportScene(apiRef.current);
      const node = editor.state.doc.nodeAt(target.pos);
      if (node?.type.name !== "drawing") {
        toast.error("O desenho foi movido ou apagado enquanto era editado.");
      } else if (!result) {
        if (target.isNew) removeIfNew();
        else toast.info("Desenho vazio: nada foi alterado.");
      } else {
        editor.view.dispatch(editor.state.tr.setNodeMarkup(target.pos, undefined, { ...node.attrs, ...result, template: null }));
      }
    } catch (e) {
      toast.error("Não foi possível salvar o desenho: " + String(e));
    } finally {
      setBusy(false);
      close();
    }
  };

  const cancel = () => {
    removeIfNew();
    close();
  };

  return (
    <div className="drawing-overlay" role="dialog" aria-label="Editor de desenho">
      <header className="drawing-overlay-bar">
        <strong>Desenho</strong>
        <span className="muted">
          Formas de Computação (autômatos, ER, UML, portas lógicas…) na <b>Biblioteca</b> à direita · arraste para o quadro
        </span>
        <span className="spacer" />
        <button type="button" className="btn" onClick={cancel} disabled={busy}>Cancelar</button>
        <button type="button" className="btn primary" onClick={finish} disabled={busy}>
          {busy ? "Salvando…" : "Concluir"}
        </button>
      </header>
      <div className="drawing-canvas">
        <Suspense fallback={<div className="loading">Carregando quadro…</div>}>
          <ExcalidrawCanvas scene={target.scene} dark={dark} style={{ sketch }} onApi={(api) => (apiRef.current = api)} />
        </Suspense>
      </div>
    </div>
  );
}
