import type { Editor } from "@tiptap/core";
import { create } from "zustand";

export interface MathTarget {
  kind: "inline" | "block";
  /** Posição do nó existente; `null` para inserir um novo na seleção atual. */
  pos: number | null;
  latex: string;
}

export interface DrawingTarget {
  pos: number;
  scene: string | null;
  isNew: boolean;
}

export interface PromptRequest {
  title: string;
  label: string;
  placeholder?: string;
  initial?: string;
  hint?: string;
  options?: Array<{ value: string; label: string }>;
  resolve(value: { text: string; option?: string } | null): void;
}

export interface TableSizeRequest {
  resolve(value: { rows: number; cols: number; header: boolean } | null): void;
}

interface EditorUiState {
  editor: Editor | null;
  math: MathTarget | null;
  drawing: DrawingTarget | null;
  prompt: PromptRequest | null;
  tableSize: TableSizeRequest | null;
  setEditor(e: Editor | null): void;
  openMath(t: MathTarget): void;
  closeMath(): void;
  openDrawing(t: DrawingTarget): void;
  closeDrawing(): void;
}

export const useEditorUi = create<EditorUiState>((set) => ({
  editor: null,
  math: null,
  drawing: null,
  prompt: null,
  tableSize: null,
  // Trocar de página fecha diálogos ligados a posições do editor anterior.
  setEditor: (editor) => set((s) => (s.editor === editor ? {} : { editor, math: null, drawing: null })),
  openMath: (math) => set({ math }),
  closeMath: () => set({ math: null }),
  openDrawing: (drawing) => set({ drawing }),
  closeDrawing: () => set({ drawing: null }),
}));

/**
 * Só devolve a resposta depois que o diálogo sumiu da tela. Antes disso o foco ainda está preso
 * no diálogo e o editor perderia a posição do cursor (a tabela ia parar no topo da página).
 */
function afterDialogCloses(fn: () => void) {
  window.setTimeout(fn, 0);
}

/** Diálogo simples de texto (ex.: expressão da tabela-verdade). */
export function askText(req: Omit<PromptRequest, "resolve">): Promise<{ text: string; option?: string } | null> {
  return new Promise((resolve) => {
    useEditorUi.setState({
      prompt: {
        ...req,
        resolve: (v) => {
          useEditorUi.setState({ prompt: null });
          afterDialogCloses(() => resolve(v));
        },
      },
    });
  });
}

/** Diálogo "Nova tabela": escolha de linhas, colunas e cabeçalho. */
export function askTableSize(): Promise<{ rows: number; cols: number; header: boolean } | null> {
  return new Promise((resolve) => {
    useEditorUi.setState({
      tableSize: {
        resolve: (v) => {
          useEditorUi.setState({ tableSize: null });
          afterDialogCloses(() => resolve(v));
        },
      },
    });
  });
}
