import { getText, getTextSerializersFromSchema, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { useEffect, useRef, useState } from "react";
import TextareaAutosize from "react-textarea-autosize";
import { toast } from "sonner";
import { EmojiButton } from "../components/EmojiButton";
import { api } from "../lib/api";
import { registerFlusher, useApp } from "../lib/store";
import type { PageData } from "../lib/types";
import { NoteEditor } from "./NoteEditor";

const SAVE_DELAY = 600;

const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
function relativeTime(ts: number): string {
  const diff = (ts - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return "agora";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

/** Carrega a página e mostra título + editor. */
export function PageView({ id }: { id: string }) {
  const [data, setData] = useState<PageData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    api
      .loadPage(id)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, [id]);

  if (error) return <div className="page-error">Não foi possível abrir a página: {error}</div>;
  // Enquanto a nova página carrega, `data` ainda é da anterior: nunca montar o editor com ela,
  // senão o conteúdo antigo seria salvo por cima da página nova.
  if (!data || data.meta.id !== id) return <div className="page-loading" aria-busy="true" />;
  return <PageBody key={data.meta.id} data={data} />;
}

function PageBody({ data }: { data: PageData }) {
  const id = data.meta.id;
  const meta = useApp((s) => s.pages.find((p) => p.id === id)) ?? data.meta;
  const patchLocal = useApp((s) => s.patchLocal);
  const setIcon = useApp((s) => s.setIcon);
  const setSaveState = useApp((s) => s.setSaveState);
  const editorRef = useRef<Editor | null>(null);
  /** Último documento visto (imutável): permite salvar mesmo após o editor ser destruído. */
  const docRef = useRef<PMNode | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const [words, setWords] = useState(0);
  const [, tick] = useState(0);

  const saveNow = async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (!dirty.current) return;
    const doc = docRef.current;
    const m = useApp.getState().pages.find((p) => p.id === id);
    if (!doc || !m) return;
    dirty.current = false;
    setSaveState("saving");
    try {
      const saved = await api.savePage({
        id,
        title: m.title,
        icon: m.icon ?? null,
        content: doc.toJSON(),
        text: getText(doc, { blockSeparator: "\n", textSerializers: getTextSerializersFromSchema(doc.type.schema) }),
      });
      patchLocal(id, { updatedAt: saved.updatedAt });
      setSaveState("saved");
    } catch (e) {
      dirty.current = true;
      setSaveState("error");
      toast.error("Erro ao salvar: " + String(e));
    }
  };

  const schedule = () => {
    dirty.current = true;
    setSaveState("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, SAVE_DELAY);
  };

  // Salva o que estiver pendente ao trocar de página ou fechar o app.
  useEffect(() => {
    const unregister = registerFlusher(saveNow);
    const onHide = () => void saveNow();
    window.addEventListener("beforeunload", onHide);
    const clock = setInterval(() => tick((n) => n + 1), 30_000);
    return () => {
      void saveNow();
      unregister();
      window.removeEventListener("beforeunload", onHide);
      clearInterval(clock);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onEditorChange = (ed: Editor) => {
    editorRef.current = ed;
    docRef.current = ed.state.doc;
    setWords(ed.storage.characterCount?.words?.() ?? 0);
    schedule();
  };

  // Clique no espaço vazio abaixo do texto leva o cursor para o fim da página (como no Notion).
  const focusEndOnBlankClick = (e: React.MouseEvent<HTMLElement>) => {
    const ed = editorRef.current;
    if (e.target !== e.currentTarget || e.button !== 0 || !ed || ed.isDestroyed) return;
    if (e.clientY <= ed.view.dom.getBoundingClientRect().bottom) return;
    e.preventDefault();
    ed.commands.focus("end");
  };

  return (
    <article className="page" onMouseDown={focusEndOnBlankClick}>
      <div className="page-head">
        <EmojiButton value={meta.icon ?? null} onChange={(icon) => setIcon(id, icon)} />
        <TextareaAutosize
          className="page-title"
          value={meta.title}
          placeholder="Sem título"
          aria-label="Título da página"
          onChange={(e) => {
            patchLocal(id, { title: e.target.value.replace(/\n/g, " ") });
            schedule();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || (e.key === "ArrowDown" && !e.shiftKey)) {
              e.preventDefault();
              const ed = editorRef.current;
              if (ed && !ed.isDestroyed) {
                ed.commands.setTextSelection(1);
                ed.view.focus();
              }
            }
          }}
        />
        <div className="page-meta">
          Editado {relativeTime(meta.updatedAt)} · {words} {words === 1 ? "palavra" : "palavras"}
        </div>
      </div>
      <NoteEditor
        content={data.content}
        onChange={onEditorChange}
        onReady={(ed) => {
          editorRef.current = ed;
          docRef.current = ed.state.doc;
          setWords(ed.storage.characterCount?.words?.() ?? 0);
          if (!data.meta.title || data.meta.title === "Sem título") {
            // Página nova: foca o título para digitar.
            document.querySelector<HTMLTextAreaElement>(".page-title")?.select();
          }
        }}
      />
    </article>
  );
}
