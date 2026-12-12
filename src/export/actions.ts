import { toast } from "sonner";
import { useEditorUi } from "../editor/editorUi";
import { api, isTauri } from "../lib/api";
import { flushAll, useApp } from "../lib/store";
import { safeFileName } from "../lib/text";
import { toMarkdown } from "./toMarkdown";
import { buildStandaloneHtml, ensureRendered, renderBody } from "./toHtml";

export type ExportKind = "pdf" | "html" | "md";

/** Exporta a página aberta. */
export async function exportCurrent(kind: ExportKind): Promise<void> {
  const editor = useEditorUi.getState().editor;
  const { currentId, pages, settings } = useApp.getState();
  const meta = pages.find((p) => p.id === currentId);
  if (!editor || !meta) return void toast.info("Abra uma página para exportar.");
  await flushAll();

  const title = meta.title.trim() || "Sem título";
  const fileName = safeFileName(title);
  const doc = await ensureRendered(editor.getJSON(), settings.drawingStyle === "sketch");

  try {
    if (kind === "md") {
      const path = await api.saveDialog(fileName, "md", "Markdown");
      if (!path) return;
      const { markdown, assets } = toMarkdown(doc, title);
      await api.writeMarkdownBundle(path, markdown, assets);
      toast.success(assets.length ? `Markdown exportado com ${assets.length} anexo(s).` : "Markdown exportado.", { description: path });
    } else if (kind === "html") {
      const path = await api.saveDialog(fileName, "html", "Página HTML");
      if (!path) return;
      await api.writeTextFile(path, await buildStandaloneHtml(doc, title, meta.icon ?? null));
      toast.success("HTML exportado.", { description: path });
    } else {
      const root = document.getElementById("print-root");
      if (!root) return;
      root.innerHTML = renderBody(doc, title, meta.icon ?? null);
      // O título do documento vira o nome sugerido do arquivo em "Salvar como PDF".
      document.title = fileName;
      await document.fonts.ready;
      await Promise.all([...root.querySelectorAll("img")].map((img) => img.decode().catch(() => {})));
      if (isTauri) toast.info("Na janela de impressão, escolha “PDF → Salvar como PDF”.");
      await api.printPage();
    }
  } catch (e) {
    toast.error("Falha ao exportar: " + (e instanceof Error ? e.message : String(e)));
  }
}
