import type { HTMLAttributes } from "react";

type CardProps = HTMLAttributes<HTMLElement> & { as?: "div" | "section" | "article" };

// Superfície com o fio e o raio da identidade (SPEC-93, item 1): fio e 5 px no `precision`,
// translúcida e sem fio com 24 px no `ambient`, fio e 18 px no `cockpit` (o --v2-radius-card).
export function Card({ as: Tag = "div", className = "", ...rest }: CardProps) {
  return (
    <Tag
      {...rest}
      className={`rounded-v2-card border border-v2-border bg-v2-surface ambient:border-transparent ${className}`}
    />
  );
}
