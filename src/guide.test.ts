import type { JSONContent } from "@tiptap/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PageMeta } from "./lib/types";

const mem = vi.hoisted(() => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  };
  return { store, pages: new Map<string, JSONContent>(), saved: [] as string[] };
});

vi.mock("./lib/api", () => ({
  isTauri: false,
  api: {
    loadPage: async (id: string) => ({ meta: { id }, content: mem.pages.get(id) }),
    savePage: async (p: { id: string; content: JSONContent }) => {
      mem.saved.push(p.id);
      mem.pages.set(p.id, p.content);
      return { id: p.id };
    },
  },
}));

const { buildGuide, plainText, upgradeGuide, GUIDE_VERSION } = await import("./guide");

const meta = (id: string, title: string): PageMeta => ({ id, title, order: 0, createdAt: 0, updatedAt: 0 });
const headings = (doc: JSONContent) => (doc.content ?? []).filter((n) => n.type === "heading" && n.attrs?.level === 1).map(plainText);

describe("guia de comandos", () => {
  it("tem as seções dos recursos novos", () => {
    const h1 = headings(buildGuide());
    expect(h1).toEqual(expect.arrayContaining(["Tabelas", "Corretor ortográfico", "Fórmulas", "Cronômetro pomodoro"]));
  });

  it("mostra todos os exemplos de fórmula sugerida (nenhum some calado)", () => {
    const text = plainText(buildGuide());
    for (const latex of ["3^{n}", "a^{n} b^{n} c^{n}", "x_{1}", "\\sqrt{2}", "\\lambda"]) expect(text).toContain(latex);
    const tables = (buildGuide().content ?? []).filter((n) => n.type === "table");
    const examples = tables.find((tb) => plainText(tb.content![0]) === "Você digita\nVira");
    expect(examples?.content).toHaveLength(15); // cabeçalho + 14 exemplos
  });
});

describe("atualizar o guia depois de uma versão nova", () => {
  beforeEach(() => {
    mem.store.clear();
    mem.pages.clear();
    mem.saved.length = 0;
  });

  it("refaz o guia gerado pelo app e marca a versão", async () => {
    mem.pages.set("g", { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Tudo o que a Lousa sabe fazer, num lugar só. Versão antiga." }] }] });
    expect(await upgradeGuide([meta("a", "Outra"), meta("g", "Guia de comandos")])).toBe(true);
    expect(mem.saved).toEqual(["g"]);
    expect(headings(mem.pages.get("g")!)).toContain("Tabelas");
    expect(localStorage.getItem("lousa.guideVersion")).toBe(String(GUIDE_VERSION));
  });

  it("não mexe num guia que o usuário reescreveu", async () => {
    mem.pages.set("g", { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Minhas anotações de LFA" }] }] });
    expect(await upgradeGuide([meta("g", "Guia de comandos")])).toBe(false);
    expect(mem.saved).toEqual([]);
  });

  it("roda uma vez por versão", async () => {
    mem.pages.set("g", { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Tudo o que a Lousa sabe fazer, num lugar só." }] }] });
    await upgradeGuide([meta("g", "Guia de comandos")]);
    await upgradeGuide([meta("g", "Guia de comandos")]);
    expect(mem.saved).toEqual(["g"]);
  });

  it("sem guia, só marca a versão", async () => {
    expect(await upgradeGuide([meta("a", "LFA")])).toBe(false);
    expect(localStorage.getItem("lousa.guideVersion")).toBe(String(GUIDE_VERSION));
  });
});
