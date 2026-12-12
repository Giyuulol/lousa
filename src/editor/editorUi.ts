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

interface EditorUiState {
  editor: Editor | null;
  math: MathTarget | null;
  drawing: DrawingTarget | null;
  prompt: PromptRequest | null;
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
  // Trocar de página fecha diálogos ligados a posições do editor anterior.
  setEditor: (editor) => set((s) => (s.editor === editor ? {} : { editor, math: null, drawing: null })),
  openMath: (math) => set({ math }),
  closeMath: () => set({ math: null }),
  openDrawing: (drawing) => set({ drawing }),
  closeDrawing: () => set({ drawing: null }),
}));

/** Diálogo simples de texto (ex.: expressão da tabela-verdade). */
export function askText(req: Omit<PromptRequest, "resolve">): Promise<{ text: string; option?: string } | null> {
  return new Promise((resolve) => {
    useEditorUi.setState({
      prompt: {
        ...req,
        resolve: (v) => {
          useEditorUi.setState({ prompt: null });
          resolve(v);
        },
      },
    });
  });
}
