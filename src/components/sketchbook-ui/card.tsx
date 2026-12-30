// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/card/Card.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; elemento configurável; furos, margem e pautas do caderno em CSS, para não esticarem com o
// cartão; `CardTitle` é do Skopia.
import type { ComponentProps, ElementType } from "react";

import { Outline } from "./outline";
import { CARD, NOTEBOOK, STICKY } from "./paths";

const SHAPES = { paper: CARD, notebook: NOTEBOOK, sticky: STICKY };

export function Card({
  as: Tag = "div",
  variant = "paper",
  className = "",
  children,
  ...props
}: ComponentProps<"div"> & { as?: ElementType; variant?: keyof typeof SHAPES }) {
  return (
    <Tag data-slot="card" data-variant={variant} className={`sk-card ${className}`} {...props}>
      <Outline shape={SHAPES[variant]} shadow />
      {variant === "notebook" && <span aria-hidden="true" className="sk-ruled" />}
      {variant === "sticky" && <Tape />}
      {children}
    </Tag>
  );
}

export function Tape() {
  return <span aria-hidden="true" data-slot="tape" className="sk-tape" />;
}

export function CardTitle({
  as: Tag = "div",
  className = "",
  ...props
}: ComponentProps<"div"> & { as?: ElementType }) {
  return <Tag data-slot="card-title" className={`sk-card-title ${className}`} {...props} />;
}
