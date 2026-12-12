import * as Popover from "@radix-ui/react-popover";
import { SmilePlus } from "lucide-react";
import { Suspense, lazy, useState } from "react";
import { useApp } from "../lib/store";

const Picker = lazy(() =>
  import("emoji-picker-react").then((m) => ({
    default: (props: { onPick(e: string): void; dark: boolean }) => (
      <m.default
        onEmojiClick={(d) => props.onPick(d.emoji)}
        emojiStyle={m.EmojiStyle.NATIVE}
        theme={props.dark ? m.Theme.DARK : m.Theme.LIGHT}
        searchPlaceHolder="Buscar emoji"
        previewConfig={{ showPreview: false }}
        lazyLoadEmojis
        width={340}
        height={380}
        categories={[
          { category: m.Categories.SUGGESTED, name: "Recentes" },
          { category: m.Categories.OBJECTS, name: "Objetos" },
          { category: m.Categories.SYMBOLS, name: "Símbolos" },
          { category: m.Categories.SMILEYS_PEOPLE, name: "Pessoas" },
          { category: m.Categories.ANIMALS_NATURE, name: "Natureza" },
          { category: m.Categories.FOOD_DRINK, name: "Comida" },
          { category: m.Categories.TRAVEL_PLACES, name: "Lugares" },
          { category: m.Categories.ACTIVITIES, name: "Atividades" },
          { category: m.Categories.FLAGS, name: "Bandeiras" },
        ]}
      />
    ),
  })),
);

/** Ícone (emoji) da página, com seletor. */
export function EmojiButton({ value, onChange, small }: { value: string | null; onChange(v: string | null): void; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const dark = useApp((s) => document.documentElement.dataset.theme === "dark" || s.settings.theme === "dark");
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" className={small ? "emoji-btn small" : value ? "page-icon" : "page-icon-add"} aria-label="Escolher ícone">
          {value ? value : small ? "📄" : (<><SmilePlus size={16} /> Adicionar ícone</>)}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover emoji-popover" sideOffset={6} align="start">
          <Suspense fallback={<div className="loading small">Carregando…</div>}>
            <Picker
              dark={dark}
              onPick={(e) => {
                onChange(e);
                setOpen(false);
              }}
            />
          </Suspense>
          {value && (
            <button type="button" className="btn ghost small full" onClick={() => { onChange(null); setOpen(false); }}>
              Remover ícone
            </button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
