// Copia fontes do Excalidraw e do MathLive e o dicionário do corretor para public/vendor (uso offline, sem CDN).
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// fileURLToPath (e não URL.pathname) para os caminhos funcionarem também no Windows.
const root = fileURLToPath(new URL("..", import.meta.url));
const out = join(root, "public", "vendor");

const excalidrawFonts = join(root, "node_modules/@excalidraw/excalidraw/dist/prod/fonts");
const excalidrawOut = join(out, "excalidraw", "fonts");
mkdirSync(excalidrawOut, { recursive: true });
for (const family of readdirSync(excalidrawFonts)) {
  if (family === "Xiaolai") continue; // fonte CJK de 12 MB, desnecessária aqui
  cpSync(join(excalidrawFonts, family), join(excalidrawOut, family), { recursive: true });
}

const mathliveFonts = join(root, "node_modules/mathlive/fonts");
if (existsSync(mathliveFonts)) {
  cpSync(mathliveFonts, join(out, "mathlive", "fonts"), { recursive: true });
}
// Dicionário do corretor (VERO, português do Brasil — o mesmo do LibreOffice).
const dictionary = join(root, "node_modules/dictionary-pt");
const dictOut = join(out, "dict");
mkdirSync(dictOut, { recursive: true });
cpSync(join(dictionary, "index.aff"), join(dictOut, "pt-BR.aff"));
cpSync(join(dictionary, "index.dic"), join(dictOut, "pt-BR.dic"));
cpSync(join(dictionary, "license"), join(dictOut, "LICENSE.txt"));

console.log("assets copiados para public/vendor");
