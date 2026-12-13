import { Extension } from "@tiptap/core";
import { closeHistory } from "@tiptap/pm/history";
import type { Node as PMNode } from "@tiptap/pm/model";
import { type EditorState, Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { useApp } from "../lib/store";
import { autoFix, checkWords, onSpellChange, spellStatus } from "./client";
import { findWords, shouldCheck } from "./words";

export const spellKey = new PluginKey<DecorationSet>("spellCheck");

export interface SpellDecoSpec {
  word: string;
}

/** Caracteres que encerram uma palavra e disparam a correção automática de acento. */
const BOUNDARY = /^[\s.,;:!?)\]}"'…»]$/;

const skipMark = (node: PMNode) => node.marks.some((m) => m.type.spec.code || m.type.name === "link");

/** Trechos de um parágrafo que não são texto corrido (código na linha, links). */
function excludedRanges(block: PMNode): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  block.forEach((child, offset) => {
    if (child.isText && skipMark(child)) out.push([offset, offset + child.nodeSize]);
  });
  return out;
}

interface ScanResult {
  decorations: Decoration[];
  unknown: string[];
  /** Pulou a palavra em que o cursor está (para não marcar enquanto se digita). */
  skippedCursorWord: boolean;
}

function scan(state: EditorState, skipCursorWord: boolean): ScanResult {
  const decorations: Decoration[] = [];
  const unknown = new Set<string>();
  let skippedCursorWord = false;
  const head = skipCursorWord && state.selection.empty ? state.selection.head : -1;

  state.doc.descendants((node, pos) => {
    if (node.type.spec.code) return false;
    if (!node.isTextblock) return true;
    const text = node.textBetween(0, node.content.size, undefined, "￼");
    const excluded = excludedRanges(node);
    const start = pos + 1;
    for (const { word, index } of findWords(text)) {
      if (!shouldCheck(word)) continue;
      const end = index + word.length;
      if (excluded.some(([a, b]) => index < b && end > a)) continue;
      const from = start + index;
      const to = start + end;
      if (head >= from && head <= to) {
        skippedCursorWord = true;
        continue;
      }
      const ok = spellStatus(word);
      if (ok === undefined) unknown.add(word);
      else if (!ok) decorations.push(Decoration.inline(from, to, { class: "spell-error" }, { word } satisfies SpellDecoSpec));
    }
    return false;
  });
  return { decorations, unknown: [...unknown], skippedCursorWord };
}

function dispatchDecorations(view: EditorView, set: DecorationSet) {
  if (!view.dom.isConnected) return;
  view.dispatch(view.state.tr.setMeta(spellKey, set).setMeta("addToHistory", false));
}

/**
 * Pede ao corretor a versão com acento da palavra que acabou de ser digitada (nao → não).
 * `text` costuma ser uma letra, mas pode vir em bloco ("voce "), como num ditado ou autocompletar.
 */
function maybeAutoFix(view: EditorView, from: number, text: string) {
  const { settings } = useApp.getState();
  if (!settings.spellcheck || !settings.autoAccents || !BOUNDARY.test(text.slice(-1))) return;
  const $from = view.state.doc.resolve(from);
  if (!$from.parent.isTextblock || $from.parent.type.spec.code) return;
  if ($from.marks().some((m) => m.type.spec.code || m.type.name === "link")) return;
  // Pontuação no fim do próprio bloco ("codigo, ") fica de fora; a que já estava no texto, não,
  // para não refazer uma correção que o usuário desfez com ⌘Z.
  const typed = text.slice(0, -1).replace(/[\s.,;:!?)\]}"'…»]+$/u, "");
  const before = view.state.doc.textBetween($from.start(), from, undefined, "\uFFFC") + typed;
  const m = /[\p{L}\p{M}\p{N}_'’-]+$/u.exec(before);
  if (!m || !/^[\p{L}\p{M}]+$/u.test(m[0]) || !shouldCheck(m[0])) return;
  const word = m[0];
  // Posições no documento depois que o texto digitado entrar.
  const wordTo = from + typed.length;
  const wordFrom = wordTo - word.length;
  void autoFix(word).then((fixed) => {
    if (!fixed || fixed === word || !view.dom.isConnected) return;
    const { state } = view;
    // O texto pode ter mudado enquanto o dicionário respondia: só troca se a palavra ainda estiver lá.
    if (wordTo > state.doc.content.size || state.doc.textBetween(wordFrom, wordTo) !== word) return;
    // Passo próprio no histórico: ⌘Z desfaz só o acento.
    view.dispatch(closeHistory(state.tr.insertText(fixed, wordFrom, wordTo)));
  });
}

/**
 * Corretor ortográfico em português do Brasil: sublinha palavras desconhecidas (clique com o
 * botão direito para ver sugestões) e põe o acento que faltou quando só há uma forma certa.
 */
export const SpellCheck = Extension.create({
  name: "spellCheck",

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: spellKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const next = tr.getMeta(spellKey) as DecorationSet | undefined;
            return next ?? set.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations: (state) => spellKey.getState(state),
          handleTextInput(view, from, _to, text) {
            maybeAutoFix(view, from, text);
            return false;
          },
        },
        view(view) {
          let timer: number | undefined;
          let skipped = false;
          let typing = false;

          const run = () => {
            const enabled = useApp.getState().settings.spellcheck;
            if (!enabled) {
              if (spellKey.getState(view.state) !== DecorationSet.empty) dispatchDecorations(view, DecorationSet.empty);
              return;
            }
            const result = scan(view.state, typing);
            skipped = result.skippedCursorWord;
            dispatchDecorations(view, DecorationSet.create(view.state.doc, result.decorations));
            // Palavras novas vão para o dicionário; quando voltarem, onSpellChange roda de novo.
            if (result.unknown.length) void checkWords(result.unknown);
          };
          const schedule = (delay: number) => {
            window.clearTimeout(timer);
            timer = window.setTimeout(run, delay);
          };

          const offSpell = onSpellChange(() => schedule(0));
          const offSettings = useApp.subscribe((s, prev) => {
            if (s.settings.spellcheck !== prev.settings.spellcheck) schedule(0);
          });
          schedule(300);

          return {
            update(v, prevState) {
              if (!v.state.doc.eq(prevState.doc)) {
                typing = true;
                schedule(350);
              } else if (!v.state.selection.eq(prevState.selection)) {
                // Saiu da palavra que estava digitando: agora pode marcar.
                typing = false;
                if (skipped) schedule(120);
              }
            },
            destroy() {
              window.clearTimeout(timer);
              offSpell();
              offSettings();
            },
          };
        },
      }),
    ];
  },
});
