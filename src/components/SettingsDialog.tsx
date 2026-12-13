import * as Dialog from "@radix-ui/react-dialog";
import { FolderOpen, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, isTauri } from "../lib/api";
import { useApp } from "../lib/store";
import type { Settings, ThemeName } from "../lib/types";
import { fileManagerName, isMac, kbd } from "../lib/platform";
import { getUserWords, onSpellChange, removeFromDictionary } from "../spell/client";

const THEMES: Array<[ThemeName, string]> = [["light", "Claro"], ["dark", "Escuro"], ["system", isMac ? "Igual ao macOS" : "Igual ao Windows"]];
const FONTS: Array<[Settings["font"], string, string]> = [
  ["atkinson", "Atkinson Hyperlegible", "Criada para máxima legibilidade (recomendada)"],
  ["serif", "Serifada", "Leitura longa, estilo livro"],
  ["system", isMac ? "Sistema (SF Pro)" : "Sistema (Segoe UI)", isMac ? "Fonte padrão do macOS" : "Fonte padrão do Windows"],
];

function Toggle({ checked, disabled, onChange, label, hint }: {
  checked: boolean;
  disabled?: boolean;
  onChange(v: boolean): void;
  label: string;
  hint: string;
}) {
  return (
    <label className={"toggle-row" + (disabled ? " is-disabled" : "")}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <b>{label}</b>
        <small>{hint}</small>
      </span>
    </label>
  );
}

/** Corretor, acentos automáticos, sugestão de fórmulas e as palavras que o usuário ensinou. */
function WritingSettings({ settings, update }: { settings: Settings; update(p: Partial<Settings>): void }) {
  const [words, setWords] = useState(getUserWords);
  useEffect(() => onSpellChange(() => setWords(getUserWords())), []);
  return (
    <section className="settings-section">
      <h3>Escrita</h3>
      <Toggle
        checked={settings.spellcheck}
        onChange={(v) => update({ spellcheck: v })}
        label="Corretor ortográfico (português do Brasil)"
        hint="Funciona sem internet. Clique com o botão direito numa palavra sublinhada para ver as sugestões."
      />
      <Toggle
        checked={settings.autoAccents}
        disabled={!settings.spellcheck}
        onChange={(v) => update({ autoAccents: v })}
        label="Pôr o acento que faltou"
        hint={`nao → não, voce → você, funcao → função. ${kbd("⌘Z")} desfaz na hora.`}
      />
      <Toggle
        checked={settings.mathSuggest}
        onChange={(v) => update({ mathSuggest: v })}
        label="Sugerir fórmulas enquanto digito"
        hint="3^n, O(n2), x ao quadrado, raiz de 2, lambda… Tab aceita, Esc ignora."
      />
      {words.length > 0 && (
        <div className="setting column">
          <span>Palavras que você adicionou ao dicionário</span>
          <div className="word-chips">
            {words.map((w) => (
              <button key={w} type="button" className="word-chip" title={`Tirar “${w}” do dicionário`} onClick={() => void removeFromDictionary(w)}>
                {w} <X size={12} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function SettingsDialog() {
  const open = useApp((s) => s.settingsOpen);
  const settings = useApp((s) => s.settings);
  const { set, updateSettings, replacePages, select } = useApp.getState();
  const [vault, setVault] = useState("");

  useEffect(() => {
    if (open) api.vaultPath().then(setVault).catch(() => {});
  }, [open]);

  const changeVault = async () => {
    try {
      const pages = await api.chooseVaultFolder();
      if (!pages) return;
      replacePages(pages);
      select(pages.find((p) => !p.parentId)?.id ?? null);
      setVault(await api.vaultPath());
      toast.success("Cofre alterado.");
    } catch (e) {
      toast.error("Não foi possível usar essa pasta: " + String(e));
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => set({ settingsOpen: o })}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog settings-dialog" aria-describedby={undefined}>
          <header className="dialog-header">
            <Dialog.Title>Configurações</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Fechar"><X size={18} /></Dialog.Close>
          </header>

          <section className="settings-section">
            <h3>Aparência</h3>
            <div className="setting">
              <span>Tema</span>
              <div className="segmented">
                {THEMES.map(([v, l]) => (
                  <button key={v} type="button" className={settings.theme === v ? "is-on" : ""} onClick={() => updateSettings({ theme: v })}>{l}</button>
                ))}
              </div>
            </div>
            <div className="setting">
              <span>Tamanho do texto <b>{settings.fontSize}px</b></span>
              <input type="range" min={14} max={24} step={1} value={settings.fontSize} onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })} />
            </div>
            <div className="setting">
              <span>Largura da página</span>
              <div className="segmented">
                <button type="button" className={!settings.wide ? "is-on" : ""} onClick={() => updateSettings({ wide: false })}>Confortável</button>
                <button type="button" className={settings.wide ? "is-on" : ""} onClick={() => updateSettings({ wide: true })}>Larga</button>
              </div>
            </div>
            <div className="setting column">
              <span>Fonte do texto</span>
              {FONTS.map(([v, l, d]) => (
                <label key={v} className={"radio-card" + (settings.font === v ? " is-on" : "")} data-font={v}>
                  <input type="radio" name="font" checked={settings.font === v} onChange={() => updateSettings({ font: v })} />
                  <span><b>{l}</b><small>{d}</small></span>
                </label>
              ))}
            </div>
            <div className="setting">
              <span>Estilo dos desenhos</span>
              <div className="segmented">
                <button type="button" className={settings.drawingStyle === "clean" ? "is-on" : ""} onClick={() => updateSettings({ drawingStyle: "clean" })}>Limpo</button>
                <button type="button" className={settings.drawingStyle === "sketch" ? "is-on" : ""} onClick={() => updateSettings({ drawingStyle: "sketch" })}>À mão</button>
              </div>
            </div>
          </section>

          <WritingSettings settings={settings} update={updateSettings} />

          <section className="settings-section">
            <h3>Cofre de notas</h3>
            <p className="muted small">As páginas ficam em arquivos JSON nesta pasta (ideal para backup, iCloud ou Git). Apagar move para <code>.trash</code>.</p>
            <code className="vault-path">{vault}</code>
            {isTauri && (
              <div className="row">
                <button type="button" className="btn" onClick={() => api.revealVault()}><FolderOpen size={15} /> Mostrar no {fileManagerName}</button>
                <button type="button" className="btn" onClick={changeVault}>Trocar pasta…</button>
              </div>
            )}
          </section>

          <section className="settings-section">
            <h3>Atalhos</h3>
            <dl className="shortcuts">
              <dt>{kbd("⌘K")}</dt><dd>Buscar / comandos</dd>
              <dt>{kbd("⌘N")}</dt><dd>Nova página</dd>
              <dt>{kbd("⌘\\")}</dt><dd>Barra lateral</dd>
              <dt>{kbd("⌘⇧L")}</dt><dd>Modo claro / escuro</dd>
              <dt>{kbd("⌘⇧S")}</dt><dd>Paleta de símbolos</dd>
              <dt>{kbd("⌘⇧P")}</dt><dd>Começar / pausar o pomodoro</dd>
              <dt>/</dt><dd>Menu de blocos</dd>
              <dt>$x$</dt><dd>Fórmula na linha</dd>
              <dt>$$ + espaço</dt><dd>Bloco de fórmula</dd>
              <dt>{kbd("⌘M · ⌘⇧M")}</dt><dd>Fórmula na linha · em bloco</dd>
              <dt>```</dt><dd>Bloco de código</dd>
              <dt>[[</dt><dd>Link para página</dd>
            </dl>
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
