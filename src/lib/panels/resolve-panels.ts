// Resolução do registro de painéis (SPEC-8): aplica ordem, painéis ocultos e painel inicial.
// Função pura: a configuração vem de um armazenamento editável (#10), então ids velhos,
// desconhecidos ou repetidos são ignorados em vez de lançar erro.

export type PanelConfig = {
  // Ids na ordem desejada. Ids que a ordem não cita vão para o fim, na ordem do registro.
  order: readonly string[];
  // Ids que não aparecem no carrossel.
  hidden: readonly string[];
  // Id do painel em que o carrossel abre.
  initial: string;
};

export type ResolvedPanels<T> = {
  panels: T[];
  // Posição do painel inicial dentro de `panels`; 0 se ele estiver oculto ou não existir.
  initialIndex: number;
};

export function resolvePanels<T extends { id: string }>(
  registry: readonly T[],
  config: PanelConfig,
): ResolvedPanels<T> {
  const byId = new Map<string, T>();
  for (const panel of registry) {
    if (!byId.has(panel.id)) byId.set(panel.id, panel);
  }

  const ordered: T[] = [];
  const placed = new Set<string>();
  for (const id of [...config.order, ...byId.keys()]) {
    const panel = byId.get(id);
    if (!panel || placed.has(id)) continue;
    placed.add(id);
    ordered.push(panel);
  }

  const hidden = new Set(config.hidden);
  const panels = ordered.filter((panel) => !hidden.has(panel.id));
  const initialIndex = Math.max(
    panels.findIndex((panel) => panel.id === config.initial),
    0,
  );

  return { panels, initialIndex };
}
