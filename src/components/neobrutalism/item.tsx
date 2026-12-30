// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/item.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia: só a caixa da mídia
// (`ItemMedia`), porque o item da lista já é um link com título e texto; preenchida pela cor do tipo; fora do leitor
// de tela; ícones em SVG próprio, no lugar do lucide-react; classes no kit.css.
export type ItemMediaType = "info" | "success" | "error";

const PATHS: Record<ItemMediaType, string> = {
  info: "M12 11v7M12 6v.01",
  success: "M5 12.5l4.5 4.5L19 7.5",
  error: "M12 5v9M12 19v.01",
};

export function ItemMedia({ type }: { type: ItemMediaType }) {
  return (
    <span aria-hidden="true" data-slot="item-media" data-type={type} className="nb-item-media">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.5}>
        <path d={PATHS[type]} strokeLinecap="square" />
      </svg>
    </span>
  );
}
