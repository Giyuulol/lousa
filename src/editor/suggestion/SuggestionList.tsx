import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from "react";
import type { SuggestionProps } from "@tiptap/suggestion";
import type { SuggestionListHandle } from "./renderer";
import { kbd } from "../../lib/platform";

export interface ListItem {
  key: string;
  title: string;
  description?: string;
  group?: string;
  icon?: ReactNode;
  hint?: string;
}

/** Lista navegável por teclado, agrupada, usada pelos menus de sugestão. */
export const SuggestionList = forwardRef<SuggestionListHandle, SuggestionProps<ListItem>>((props, ref) => {
  const { items, command } = props;
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => setIndex(0), [items]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  useImperativeHandle(ref, () => ({
    onKeyDown({ event }) {
      if (!items.length) return false;
      if (event.key === "ArrowDown") {
        setIndex((i) => (i + 1) % items.length);
        return true;
      }
      if (event.key === "ArrowUp") {
        setIndex((i) => (i - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        command(items[index]);
        return true;
      }
      return false;
    },
  }));

  if (!items.length) {
    return <div className="suggest-menu suggest-empty">Nenhum resultado</div>;
  }

  let lastGroup: string | undefined;
  return (
    <div className="suggest-menu" ref={listRef} role="listbox">
      {items.map((item, i) => {
        const header = item.group && item.group !== lastGroup ? item.group : null;
        lastGroup = item.group;
        return (
          <div key={item.key}>
            {header && <div className="suggest-group">{header}</div>}
            <button
              type="button"
              data-index={i}
              role="option"
              aria-selected={i === index}
              className={"suggest-item" + (i === index ? " is-active" : "")}
              onMouseEnter={() => setIndex(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                command(item);
              }}
            >
              <span className="suggest-icon">{item.icon}</span>
              <span className="suggest-text">
                <span className="suggest-title">{item.title}</span>
                {item.description && <span className="suggest-desc">{item.description}</span>}
              </span>
              {item.hint && <kbd className="suggest-hint">{kbd(item.hint)}</kbd>}
            </button>
          </div>
        );
      })}
    </div>
  );
});
SuggestionList.displayName = "SuggestionList";
