import { useKit } from "@/components/cabine-v2/kit";
import type { AttentionItem as Item } from "@/lib/attention/types";
import { categoryTone, itemAccessibleName, itemTag, relativeAge } from "@/lib/attention/view";
import {
  ATTENTION_ITEM_CLASS,
  ATTENTION_TONE_CLASS,
  TASKS_TAG_CLASS,
} from "@/lib/cabine-v2/classes";

// Ícones decorativos do número: PR (dois nós ligados) ou issue (círculo com ponto).
function KindIcon({ kind }: { kind: "issue" | "pr" }) {
  return (
    <svg
      aria-hidden="true"
      data-kind={kind}
      viewBox="0 0 16 16"
      className="inline-block size-3 shrink-0 align-[-1px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      {kind === "pr" ? (
        <>
          <circle cx="4" cy="3.5" r="1.75" />
          <circle cx="4" cy="12.5" r="1.75" />
          <circle cx="12" cy="12.5" r="1.75" />
          <path d="M4 5.25v5.5M12 10.75V6.5a2 2 0 0 0-2-2H7.5" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6" />
          <circle cx="8" cy="8" r="1" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

// Um item da lista (SPEC-86): o item inteiro é um link para a página oficial no GitHub. O
// título é sempre texto puro (o React escapa; nada de HTML ou Markdown).
export function AttentionItemLink({
  item,
  repoName,
  now,
}: {
  item: Item;
  repoName: string;
  now: number;
}) {
  const kit = useKit();
  const tone = ATTENTION_TONE_CLASS[categoryTone(item.category)];
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={itemAccessibleName(item, repoName)}
      className={ATTENTION_ITEM_CLASS}
    >
      <span
        aria-hidden="true"
        className={`hidden h-8 w-[3px] shrink-0 precision:block ${tone.bar}`}
      />
      {kit?.AttentionIcon && <kit.AttentionIcon category={item.category} />}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm text-v2-foreground" title={item.title}>
          {item.title}
        </span>
        <span className="flex min-h-4 min-w-0 items-center gap-1.5 text-xs leading-4 text-v2-muted">
          <span className={`${TASKS_TAG_CLASS} shrink-0 ${tone.tag}`}>{itemTag(item)}</span>
          <span className="truncate">{repoName}</span>
          {item.number !== null && item.kind !== "repo" && (
            <span className="inline-flex shrink-0 items-center gap-0.5 font-mono tabular-nums">
              <KindIcon kind={item.kind} />#{item.number}
            </span>
          )}
          <span className="ml-auto shrink-0 font-mono whitespace-nowrap tabular-nums">
            {relativeAge(item.updatedAt, now)}
          </span>
        </span>
      </span>
    </a>
  );
}
