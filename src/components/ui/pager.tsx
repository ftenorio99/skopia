"use client";

import { ChevronIcon } from "@/components/cabine-v2/icons";

type PagerProps = {
  // Página atual, a partir de 1.
  page: number;
  pageCount: number;
  onPrevious: () => void;
  onNext: () => void;
};

const BUTTON =
  "flex size-11 items-center justify-center rounded-v2-control bg-v2-control text-v2-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus disabled:cursor-not-allowed disabled:opacity-40";

// Paginação de listas (SPEC-93, item 1): anterior, "N de M" e próxima, com controles de 44 px.
export function Pager({ page, pageCount, onPrevious, onNext }: PagerProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Página anterior"
        disabled={page <= 1}
        onClick={onPrevious}
        className={BUTTON}
      >
        <ChevronIcon direction="left" className="size-5" />
      </button>
      <p aria-live="polite" className="min-w-14 text-center text-[15px] text-v2-muted tabular-nums">
        {page} de {pageCount}
      </p>
      <button
        type="button"
        aria-label="Próxima página"
        disabled={page >= pageCount}
        onClick={onNext}
        className={BUTTON}
      >
        <ChevronIcon direction="right" className="size-5" />
      </button>
    </div>
  );
}
