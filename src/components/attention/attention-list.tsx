import type { AttentionItem } from "@/lib/attention/types";

import { AttentionItemLink } from "./attention-item";

// Página atual da lista (4 itens, sem rolagem), na ordem do retrato.
export function AttentionList({
  items,
  repoName,
  now,
}: {
  items: readonly AttentionItem[];
  repoName: (fullName: string) => string;
  now: number;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => (
        <li key={item.id} className="min-w-0">
          <AttentionItemLink item={item} repoName={repoName(item.repo)} now={now} />
        </li>
      ))}
    </ul>
  );
}
