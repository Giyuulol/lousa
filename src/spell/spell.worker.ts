/// <reference lib="webworker" />
import { createEngine, type SpellEngine } from "./engine";

/** O corretor roda aqui, fora da tela, para o dicionário (5 MB) não travar a digitação. */
let engine: SpellEngine | null = null;

export type SpellRequest =
  | { id: number; type: "init"; aff: ArrayBuffer; dic: ArrayBuffer; extra: string[] }
  | { id: number; type: "check"; words: string[] }
  | { id: number; type: "suggest"; word: string }
  | { id: number; type: "add" | "remove"; word: string };

self.onmessage = async (e: MessageEvent<SpellRequest>) => {
  const req = e.data;
  try {
    let result: unknown = true;
    if (req.type === "init") {
      engine = await createEngine(new Uint8Array(req.aff), new Uint8Array(req.dic), req.extra);
    } else if (!engine) {
      throw new Error("corretor ainda não carregou");
    } else if (req.type === "check") {
      result = req.words.map((w) => engine!.check(w));
    } else if (req.type === "suggest") {
      result = engine.suggest(req.word);
    } else if (req.type === "add") {
      engine.add(req.word);
    } else {
      engine.remove(req.word);
    }
    self.postMessage({ id: req.id, result });
  } catch (err) {
    self.postMessage({ id: req.id, error: err instanceof Error ? err.message : String(err) });
  }
};
