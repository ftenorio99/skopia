// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/card.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; só a raiz e o título; elemento configurável; `fill` pinta o cartão com a cor do tema.
import type { ComponentProps, ElementType } from "react";

export function Card({
  as: Tag = "div",
  fill = false,
  className = "",
  ...props
}: ComponentProps<"div"> & { as?: ElementType; fill?: boolean }) {
  return <Tag data-slot="card" data-fill={fill} className={`nb-card ${className}`} {...props} />;
}

export function CardTitle({
  as: Tag = "div",
  className = "",
  ...props
}: ComponentProps<"div"> & { as?: ElementType }) {
  return <Tag data-slot="card-title" className={`nb-card-title ${className}`} {...props} />;
}
