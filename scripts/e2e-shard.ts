// Regra de divisão dos testes e2e entre as máquinas do CI (#106), usada pelo
// `e2e/shard-reporter.ts`: rodízio pela posição do teste na lista da suíte.
export type Shard = { current: number; total: number };

// O teste na posição `index` (a partir de 0) vai para a parte (index mod total) + 1.
export function isInShard(index: number, shard: Shard): boolean {
  return index % shard.total === shard.current - 1;
}
