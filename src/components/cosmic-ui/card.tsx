// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/card.tsx`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças do
// Skopia: molduras Bevel; o elemento e o nível do título vêm de quem usa; classes na folha kit.css.
import type { ComponentProps, ElementType, Ref } from "react";

import { Frame } from "./frame";
import { BEVEL, BEVEL_BOX } from "./paths";

export function Card({
  as: Tag = "div",
  size = "default",
  className = "",
  children,
  ...props
}: ComponentProps<"div"> & {
  as?: ElementType;
  size?: "default" | "sm";
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <Tag data-slot="card" data-size={size} {...props} className={`cx-card ${className}`}>
      <Frame paths={size === "sm" ? BEVEL : BEVEL_BOX} />
      {children}
    </Tag>
  );
}

export function CardTitle({
  as: Tag = "div",
  className = "",
  ...props
}: ComponentProps<"div"> & { as?: ElementType }) {
  return <Tag data-slot="card-title" {...props} className={`cx-title ${className}`} />;
}
