import type { FullConfig, Reporter, Suite, TestCase, TestRun } from "@playwright/test/reporter";

import { isInShard } from "../scripts/e2e-shard";

// Divide os testes entre as máquinas do `--shard=x/y` em rodízio (#106), no lugar da divisão
// nativa do Playwright, que corta a lista em blocos contínuos: como os testes demorados se
// concentram em poucos arquivos (Spotify e Produtividade da Cabine v2), os blocos saíam
// desiguais, e uma parte levava o dobro das outras. No rodízio, o n-ésimo teste vai para a
// parte (n mod y) + 1, e os testes de um arquivo se espalham por todas as partes.
// Os projetos de preparo (`setup` e `auth`) rodam em todas as partes: cada máquina tem o
// próprio banco. Sem `--shard`, o reporter não faz nada e a suíte roda inteira.
export default class ShardReporter implements Reporter {
  async preprocess({
    config,
    suite,
    testRun,
  }: {
    config: FullConfig;
    suite: Suite;
    testRun: TestRun;
  }): Promise<void> {
    if (!config.shard) return;
    testRun.skipSharding();

    // Projetos que são dependência de outro (preparo) ficam fora da divisão.
    const dependencies = new Set(config.projects.flatMap((project) => project.dependencies));
    const tests: TestCase[] = [];
    for (const projectSuite of suite.suites) {
      const project = projectSuite.project();
      if (project && dependencies.has(project.name)) continue;
      tests.push(...projectSuite.allTests());
    }

    tests.forEach((test, index) => {
      if (!isInShard(index, config.shard!)) testRun.exclude(test);
    });
  }

  printsToStdio(): boolean {
    return false;
  }
}
