// Runtime de atualização das fontes, sem React (SPEC-9, ADR 0004): agenda as buscas,
// deduplica assinantes pela chave, pausa o que não está visível e calcula o estado.

import { cacheKey, readCache, writeCache } from "./cache";
import type { Source } from "./define-source";
import { UnauthorizedError } from "./fetch-json";

export type SourceState = "loading" | "ready" | "stale" | "error" | "paused" | "unauthorized";

export type SourceSnapshot<T> = {
  state: SourceState;
  data: T | undefined;
  fetchedAt: number | undefined;
  error: Error | undefined;
};

export type SubscriptionHandle = {
  setActive(active: boolean): void;
  unsubscribe(): void;
};

export type RefreshRuntime = ReturnType<typeof createRefreshRuntime>;

// Retrato de uma fonte que ninguém assinou ainda; é também o do servidor.
export const INITIAL_SNAPSHOT: SourceSnapshot<never> = Object.freeze({
  state: "loading",
  data: undefined,
  fetchedAt: undefined,
  error: undefined,
});

type Subscriber = { active: boolean; onChange: () => void };

type Entry = {
  source: Source<unknown>;
  subscribers: Set<Subscriber>;
  snapshot: SourceSnapshot<unknown>;
  cacheRead: boolean;
  data: unknown;
  fetchedAt: number | undefined;
  // Fim da última busca, com sucesso ou falha.
  attemptedAt: number | undefined;
  // Erro da última busca; some no próximo sucesso.
  error: Error | undefined;
  inFlight: AbortController | undefined;
  nextTimer: ReturnType<typeof setTimeout> | undefined;
  timeoutTimer: ReturnType<typeof setTimeout> | undefined;
  staleTimer: ReturnType<typeof setTimeout> | undefined;
};

type Outcome = { ok: true; data: unknown } | { ok: false; error: unknown };

export function createRefreshRuntime({
  userId,
  storage,
}: {
  userId: string;
  storage: Storage | null;
}) {
  const entries = new Map<string, Entry>();
  let pageVisible = true;
  let paused = false;

  function isActive(entry: Entry) {
    if (!pageVisible || paused) return false;
    return [...entry.subscribers].some((subscriber) => subscriber.active);
  }

  function computeState(entry: Entry): SourceState {
    // A ordem dos testes é a prioridade dos estados.
    if (entry.error instanceof UnauthorizedError) return "unauthorized";
    if (!isActive(entry)) return "paused";
    if (entry.fetchedAt === undefined && !entry.error) return "loading";
    if (entry.error) return "error";
    const age = Date.now() - entry.fetchedAt!;
    return age < 0 || age >= entry.source.staleAfterMs ? "stale" : "ready";
  }

  // Troca o retrato só quando algo muda, como pede o `useSyncExternalStore`.
  function publish(entry: Entry) {
    clearTimeout(entry.staleTimer);
    const { data, fetchedAt, error } = entry;
    const state = computeState(entry);

    // Passa a `stale` no instante certo, mesmo sem nova busca.
    if (state === "ready") {
      const remaining = entry.source.staleAfterMs - (Date.now() - fetchedAt!);
      entry.staleTimer = setTimeout(() => publish(entry), remaining);
    }

    const previous = entry.snapshot;
    if (
      previous.state === state &&
      previous.data === data &&
      previous.fetchedAt === fetchedAt &&
      previous.error === error
    ) {
      return;
    }
    entry.snapshot = { state, data, fetchedAt, error };
    for (const subscriber of [...entry.subscribers]) subscriber.onChange();
  }

  function clearNext(entry: Entry) {
    clearTimeout(entry.nextTimer);
    entry.nextTimer = undefined;
  }

  function schedule(entry: Entry) {
    if (!isActive(entry)) {
      clearNext(entry);
      return;
    }
    if (entry.error instanceof UnauthorizedError) return;
    if (entry.inFlight || entry.nextTimer !== undefined) return;

    const { intervalMs } = entry.source;
    const elapsed = entry.attemptedAt === undefined ? undefined : Date.now() - entry.attemptedAt;
    // Tentativa no futuro (relógio voltou) conta como intervalo vencido.
    if (elapsed === undefined || elapsed < 0 || elapsed >= intervalMs) {
      startFetch(entry);
    } else {
      entry.nextTimer = setTimeout(() => {
        entry.nextTimer = undefined;
        startFetch(entry);
      }, intervalMs - elapsed);
    }
  }

  function update(entry: Entry) {
    schedule(entry);
    publish(entry);
  }

  function startFetch(entry: Entry) {
    const controller = new AbortController();
    entry.inFlight = controller;

    function finish(outcome: Outcome) {
      // Resultado de uma busca abortada ou que já estourou o tempo é ignorado.
      if (entry.inFlight !== controller) return;
      clearTimeout(entry.timeoutTimer);
      entry.inFlight = undefined;
      entry.attemptedAt = Date.now();

      if (outcome.ok) {
        entry.data = outcome.data;
        entry.fetchedAt = entry.attemptedAt;
        entry.error = undefined;
        if (entry.source.cache) {
          writeCache(storage, cacheKey(userId, entry.source.key), {
            fetchedAt: entry.fetchedAt,
            data: entry.data,
          });
        }
      } else {
        const { error } = outcome;
        entry.error = error instanceof Error ? error : new Error(String(error));
      }
      update(entry);
    }

    entry.timeoutTimer = setTimeout(() => {
      finish({ ok: false, error: new Error("Tempo esgotado") });
      controller.abort();
    }, entry.source.timeoutMs);

    let request: Promise<unknown>;
    try {
      request = entry.source.fetcher(controller.signal);
    } catch (error) {
      request = Promise.reject(error);
    }
    request.then(
      (data) => finish({ ok: true, data }),
      (error: unknown) => finish({ ok: false, error }),
    );
  }

  // Cancela a agenda e aborta a busca; o dado continua em memória.
  function stop(entry: Entry) {
    clearNext(entry);
    clearTimeout(entry.timeoutTimer);
    clearTimeout(entry.staleTimer);
    const controller = entry.inFlight;
    entry.inFlight = undefined;
    controller?.abort();
  }

  function getEntry(source: Source<unknown>) {
    let entry = entries.get(source.key);
    if (!entry) {
      entry = {
        source,
        subscribers: new Set(),
        snapshot: INITIAL_SNAPSHOT,
        cacheRead: false,
        data: undefined,
        fetchedAt: undefined,
        attemptedAt: undefined,
        error: undefined,
        inFlight: undefined,
        nextTimer: undefined,
        timeoutTimer: undefined,
        staleTimer: undefined,
      };
      entries.set(source.key, entry);
    }
    return entry;
  }

  // O cache é lido uma vez, no primeiro assinante da fonte, antes de qualquer busca.
  function loadCache(entry: Entry) {
    if (entry.cacheRead) return;
    entry.cacheRead = true;
    if (!entry.source.cache) return;
    const cached = readCache(storage, cacheKey(userId, entry.source.key));
    if (!cached) return;
    entry.data = cached.data;
    entry.fetchedAt = cached.fetchedAt;
    entry.attemptedAt = cached.fetchedAt;
  }

  function updateAll() {
    for (const entry of entries.values()) update(entry);
  }

  const runtime = {
    subscribe<T>(
      source: Source<T>,
      { active }: { active: boolean },
      onChange: () => void,
    ): SubscriptionHandle {
      const entry = getEntry(source);
      const subscriber: Subscriber = { active, onChange };
      loadCache(entry);
      entry.subscribers.add(subscriber);
      update(entry);

      return {
        setActive(next) {
          if (!entry.subscribers.has(subscriber) || subscriber.active === next) return;
          subscriber.active = next;
          update(entry);
        },
        unsubscribe() {
          if (!entry.subscribers.delete(subscriber)) return;
          if (entry.subscribers.size === 0) stop(entry);
          update(entry);
        },
      };
    },

    // Leitura passiva (SPEC-93, trilho da Cabine v3): lê o cache e avisa quando o retrato muda,
    // mas nunca conta como assinante visível, então não dispara busca nem muda o intervalo.
    subscribePassive<T>(source: Source<T>, onChange: () => void): () => void {
      return runtime.subscribe(source, { active: false }, onChange).unsubscribe;
    },

    getSnapshot<T>(source: Source<T>): SourceSnapshot<T> {
      return (entries.get(source.key)?.snapshot ?? INITIAL_SNAPSHOT) as SourceSnapshot<T>;
    },

    // Pedido do usuário: busca na hora, e é o único jeito de sair do `unauthorized`.
    refresh<T>(source: Source<T>) {
      const entry = entries.get(source.key);
      if (!entry || entry.subscribers.size === 0 || entry.inFlight) return;
      clearNext(entry);
      startFetch(entry);
    },

    setPageVisible(visible: boolean) {
      pageVisible = visible;
      updateAll();
    },

    // Pausa global, para o modo de baixo consumo (#14).
    setPaused(value: boolean) {
      paused = value;
      updateAll();
    },

    // Para tudo e solta os assinantes. O runtime continua utilizável, porque o Strict Mode
    // do React desmonta e monta os efeitos de novo.
    dispose() {
      for (const entry of entries.values()) {
        entry.subscribers.clear();
        stop(entry);
        publish(entry);
      }
    },
  };

  return runtime;
}
