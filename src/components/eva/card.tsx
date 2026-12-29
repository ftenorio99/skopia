"use client";

import type { ReactNode } from "react";

import "./eva.css";

// Cartão do Hoje na linguagem do kit (SPEC-122).
export function EvaCard({
  title,
  count,
  alarm,
  children,
}: {
  title: string;
  count?: string | null;
  alarm?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="eva-card">
      <div className="eva-card-head">
        <h3 className="eva-card-title">{title}</h3>
        {count && <span className="eu-badge">{count}</span>}
      </div>
      {children}
      {alarm}
    </section>
  );
}

export function EvaTag({
  tone,
  children,
}: {
  tone: "active" | "idle" | "overdue";
  children: ReactNode;
}) {
  if (tone === "overdue") return <span className="eva-overdue eva-blink">{children}</span>;
  return (
    <span className="eu-badge" data-variant={tone === "active" ? "mint" : undefined}>
      {children}
    </span>
  );
}
