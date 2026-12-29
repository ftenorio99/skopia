// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/card-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// só a raiz e o título, com as classes no kit.css; sem `backdrop-filter` (sobre o fundo de luzes não aparece);
// sem o realce ao passar o mouse; elemento configurável; entra com o `fade-in` do kit.
import type { ComponentProps, ElementType } from "react";

type CardProps = ComponentProps<"div"> & {
  as?: ElementType;
  intensity?: "medium" | "strong";
};

export function Card({
  as: Tag = "div",
  intensity = "medium",
  className = "",
  ...props
}: CardProps) {
  return (
    <Tag
      data-slot="card"
      data-intensity={intensity}
      className={`gl-card gl-fade-in ${className}`}
      {...props}
    />
  );
}

export function CardTitle({
  as: Tag = "div",
  className = "",
  ...props
}: ComponentProps<"div"> & { as?: ElementType }) {
  return <Tag data-slot="card-title" className={`gl-card-title ${className}`} {...props} />;
}
