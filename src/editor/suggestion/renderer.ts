import { ReactRenderer } from "@tiptap/react";
import type { SuggestionKeyDownProps, SuggestionOptions, SuggestionProps } from "@tiptap/suggestion";
import { computePosition, flip, offset, shift } from "@floating-ui/dom";
import type { ComponentType } from "react";

export interface SuggestionListHandle {
  onKeyDown(props: SuggestionKeyDownProps): boolean;
}

/** Renderiza uma lista de sugestões (menu "/" e links "[[") flutuando junto ao cursor. */
export function floatingSuggestion<I>(
  Component: ComponentType<SuggestionProps<I> & { ref?: React.Ref<SuggestionListHandle> }>,
): SuggestionOptions<I>["render"] {
  return () => {
    let renderer: ReactRenderer<SuggestionListHandle, SuggestionProps<I>> | null = null;
    let el: HTMLElement | null = null;

    const place = (props: SuggestionProps<I>) => {
      const rect = props.clientRect?.();
      if (!el || !rect) return;
      const virtual = { getBoundingClientRect: () => rect };
      computePosition(virtual, el, {
        placement: "bottom-start",
        strategy: "fixed",
        middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 })],
      }).then(({ x, y }) => {
        if (el) Object.assign(el.style, { left: `${x}px`, top: `${y}px` });
      });
    };

    const destroy = () => {
      el?.remove();
      renderer?.destroy();
      el = null;
      renderer = null;
    };

    return {
      onStart(props) {
        renderer = new ReactRenderer(Component as never, { props, editor: props.editor });
        el = renderer.element as HTMLElement;
        Object.assign(el.style, { position: "fixed", zIndex: "60", left: "0px", top: "0px" });
        document.body.appendChild(el);
        place(props);
      },
      onUpdate(props) {
        renderer?.updateProps(props);
        place(props);
      },
      onKeyDown(props) {
        if (props.event.key === "Escape") {
          destroy();
          return true;
        }
        return renderer?.ref?.onKeyDown(props) ?? false;
      },
      onExit() {
        destroy();
      },
    };
  };
}
