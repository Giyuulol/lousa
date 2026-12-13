import type { JSONContent } from "@tiptap/core";

export interface PageMeta {
  id: string;
  title: string;
  icon?: string | null;
  parentId?: string | null;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface PageData {
  meta: PageMeta;
  content: JSONContent;
}

export interface SearchHit {
  id: string;
  title: string;
  snippet: string;
}

export interface SavePayload {
  id: string;
  title: string;
  icon: string | null;
  content: JSONContent;
  text: string;
}

export type ThemeName = "light" | "dark" | "system";

export interface Settings {
  theme: ThemeName;
  fontSize: number;
  wide: boolean;
  font: "atkinson" | "system" | "serif";
  drawingStyle: "clean" | "sketch";
  /** Corretor ortográfico próprio (português do Brasil). */
  spellcheck: boolean;
  /** Põe o acento que faltou quando só há uma forma certa (nao → não). */
  autoAccents: boolean;
  /** Sugere transformar 3^n, O(n2), "x ao quadrado"… em fórmula. */
  mathSuggest: boolean;
}
