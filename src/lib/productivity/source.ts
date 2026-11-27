import { defineSource } from "@/lib/runtime/define-source";
import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { fetchProductivity } from "./fetch-productivity";

// Com cache de leitura: ao abrir, a contagem aparece na hora a partir do `endsAt` guardado.
// Nenhuma ação é gravada no aparelho (SPEC-37).
export const productivitySource = defineSource({
  key: "productivity",
  fetcher: fetchProductivity,
  ...refreshPolicies.productivity,
  cache: true,
});
