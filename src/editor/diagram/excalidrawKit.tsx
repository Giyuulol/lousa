/**
 * Tudo que depende do Excalidraw fica neste módulo, carregado sob demanda
 * (o pacote é grande e só é necessário ao desenhar).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { Excalidraw, convertToExcalidrawElements, exportToSvg, serializeAsJSON } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { useMemo } from "react";
import { DRAWING_TEMPLATES, setShapeStyle, shapeSections } from "./shapes";

export type ExcalidrawApi = {
  getSceneElements(): readonly any[];
  getAppState(): any;
  getFiles(): any;
};

export interface DrawingStyle {
  sketch: boolean;
}

const styleFor = (s: DrawingStyle) => ({ roughness: s.sketch ? 1 : 0, fontFamily: s.sketch ? 5 : 6 });

function buildLibrary(style: DrawingStyle) {
  setShapeStyle(styleFor(style));
  const now = Date.now();
  return shapeSections().flatMap((section, si) =>
    section.items.map((it, ii) => ({
      id: `cs-${si}-${ii}`,
      status: "published" as const,
      created: now - si * 1000 - ii,
      name: `${section.title} · ${it.name}`,
      elements: convertToExcalidrawElements(it.elements as any, { regenerateIds: true }),
    })),
  );
}

async function svgOf(elements: readonly any[], appState: any, files: any): Promise<string> {
  const svg = await exportToSvg({
    elements: elements as any,
    appState: { ...appState, exportBackground: false, exportWithDarkMode: false, exportEmbedScene: false },
    files: files ?? {},
    exportPadding: 16,
  });
  return svg.outerHTML;
}

/** Cor do papel creme do tema claro (no escuro o Excalidraw inverte o quadro). */
const PAPER = "#faf6ec";

/** Cena + SVG de um modelo pronto (autômato, ER, circuito). */
export async function sceneFromTemplate(key: string, style: DrawingStyle): Promise<{ scene: string; svg: string } | null> {
  const t = DRAWING_TEMPLATES[key];
  if (!t) return null;
  setShapeStyle(styleFor(style));
  const elements = convertToExcalidrawElements(t.build() as any, { regenerateIds: true });
  const appState = { viewBackgroundColor: PAPER };
  return { scene: serializeAsJSON(elements, appState as any, {}, "local"), svg: await svgOf(elements, appState, {}) };
}

/** Exporta o que está no quadro. `null` se estiver vazio. */
export async function exportScene(api: ExcalidrawApi): Promise<{ scene: string; svg: string } | null> {
  const elements = api.getSceneElements().filter((e) => !e.isDeleted);
  if (!elements.length) return null;
  const appState = api.getAppState();
  const files = api.getFiles();
  return { scene: serializeAsJSON(elements as any, appState, files, "local"), svg: await svgOf(elements, appState, files) };
}

interface CanvasProps {
  scene: string | null;
  dark: boolean;
  style: DrawingStyle;
  onApi(api: ExcalidrawApi): void;
}

export default function ExcalidrawCanvas({ scene, dark, style, onApi }: CanvasProps) {
  const initialData = useMemo(() => {
    const data = scene ? JSON.parse(scene) : {};
    const s = styleFor(style);
    return {
      elements: data.elements ?? [],
      files: data.files ?? {},
      appState: {
        ...(data.appState ?? {}),
        viewBackgroundColor: PAPER,
        currentItemRoughness: s.roughness,
        currentItemFontFamily: s.fontFamily,
        openSidebar: { name: "default", tab: "library" },
      },
      libraryItems: buildLibrary(style),
      scrollToContent: true,
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Excalidraw
      excalidrawAPI={(api: any) => onApi(api)}
      initialData={initialData as any}
      langCode="pt-BR"
      theme={dark ? "dark" : "light"}
      UIOptions={{
        canvasActions: { loadScene: false, saveToActiveFile: false, export: false, toggleTheme: false, saveAsImage: true },
        dockedSidebarBreakpoint: 0,
      }}
    />
  );
}
