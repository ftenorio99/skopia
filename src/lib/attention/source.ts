import { defineSource, type Source } from "@/lib/runtime/define-source";
import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { fetchAttention } from "./fetch-attention";
import type { AttentionSnapshot } from "./types";

const sources = new Map<string, Source<AttentionSnapshot>>();

/**
 * Chave da fonte, `attention-<hash>`: a mesma lista em outra ordem ou caixa dá a mesma chave
 * (hash FNV-1a de 32 bits, como a do clima; o runtime aceita só `[a-z0-9-]`).
 */
export function attentionSourceKey(repos: readonly string[]): string {
  const input = [...repos]
    .map((repo) => repo.toLowerCase())
    .sort()
    .join(",");
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `attention-${hash.toString(16).padStart(8, "0")}`;
}

// Uma fonte por lista de repositórios, com cache de leitura: lista nova nunca mostra o
// retrato da anterior (como o clima, SPEC-24), e o GitHub fora do ar mostra o último retrato
// como desatualizado (ADR 0004, SPEC-85).
export function getAttentionSource(repos: readonly string[]): Source<AttentionSnapshot> {
  const key = attentionSourceKey(repos);
  let source = sources.get(key);
  if (!source) {
    source = defineSource({
      key,
      fetcher: fetchAttention,
      ...refreshPolicies.attention,
      cache: true,
    });
    sources.set(key, source);
  }
  return source;
}
