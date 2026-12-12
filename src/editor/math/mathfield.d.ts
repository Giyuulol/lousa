import type { DetailedHTMLProps, HTMLAttributes } from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "math-field": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        "math-virtual-keyboard-policy"?: string;
        "smart-fence"?: string;
        "default-mode"?: string;
      };
    }
  }
}
