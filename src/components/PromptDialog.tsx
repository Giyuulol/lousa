import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { useEditorUi } from "../editor/editorUi";

/** Diálogo de texto genérico (links, tabela-verdade…). */
export function PromptDialog() {
  const req = useEditorUi((s) => s.prompt);
  const [text, setText] = useState("");
  const [option, setOption] = useState<string | undefined>();

  useEffect(() => {
    setText(req?.initial ?? "");
    setOption(req?.options?.[0]?.value);
  }, [req]);

  if (!req) return null;
  return (
    <Dialog.Root open onOpenChange={(o) => !o && req.resolve(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog prompt-dialog" aria-describedby={undefined} onCloseAutoFocus={(e) => e.preventDefault()}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              req.resolve({ text, option });
            }}
          >
            <Dialog.Title className="dialog-title">{req.title}</Dialog.Title>
            <label className="field-label" htmlFor="prompt-input">{req.label}</label>
            <input id="prompt-input" className="text-input" autoFocus value={text} placeholder={req.placeholder} onChange={(e) => setText(e.target.value)} />
            {req.hint && <p className="muted small">{req.hint}</p>}
            {req.options && (
              <div className="segmented">
                {req.options.map((o) => (
                  <button type="button" key={o.value} className={option === o.value ? "is-on" : ""} onClick={() => setOption(o.value)}>{o.label}</button>
                ))}
              </div>
            )}
            <footer className="dialog-footer">
              <span className="spacer" />
              <button type="button" className="btn" onClick={() => req.resolve(null)}>Cancelar</button>
              <button type="submit" className="btn primary">OK</button>
            </footer>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
