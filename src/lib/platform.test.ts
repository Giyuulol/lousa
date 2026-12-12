import { describe, expect, it } from "vitest";
import { formatShortcut } from "./platform";

describe("formatShortcut", () => {
  it("mantém a notação do Mac no Mac", () => {
    expect(formatShortcut("⌘⇧S", true)).toBe("⌘⇧S");
  });
  it("troca ⌘ ⇧ ⌥ ↩ por Ctrl, Shift, Alt e Enter fora do Mac", () => {
    expect(formatShortcut("⌘⇧S", false)).toBe("Ctrl+Shift+S");
    expect(formatShortcut("⌘⌥1", false)).toBe("Ctrl+Alt+1");
    expect(formatShortcut("⌘↩", false)).toBe("Ctrl+Enter");
    expect(formatShortcut("⇧↩", false)).toBe("Shift+Enter");
    expect(formatShortcut("⌘\\", false)).toBe("Ctrl+\\");
  });
  it("converte cada atalho de uma lista", () => {
    expect(formatShortcut("⌘M · ⌘⇧M", false)).toBe("Ctrl+M · Ctrl+Shift+M");
  });
  it("não mexe em atalhos sem modificador", () => {
    expect(formatShortcut("```", false)).toBe("```");
  });
});
