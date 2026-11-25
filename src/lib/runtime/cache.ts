// Cache de leitura das fontes no localStorage (SPEC-9, ADR 0004). Nenhuma função lança: com o
// Storage indisponível ou cheio, o app segue sem cache.

const PREFIX = "skopia:cache:";
const VERSION = 1;

export type CachedEntry = { fetchedAt: number; data: unknown };

export function cacheKey(userId: string, key: string) {
  return `${PREFIX}${userId}:${key}`;
}

// `null` no servidor ou quando o navegador bloqueia o acesso ao localStorage.
export function getLocalStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function parseEntry(raw: string): CachedEntry | null {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    if (!("v" in value) || value.v !== VERSION) return null;
    if (!("fetchedAt" in value) || !Number.isFinite(value.fetchedAt)) return null;
    if (!("data" in value)) return null;
    return { fetchedAt: value.fetchedAt as number, data: value.data };
  } catch {
    return null;
  }
}

// Entrada inválida é apagada.
export function readCache(storage: Storage | null, key: string): CachedEntry | null {
  try {
    const raw = storage?.getItem(key) ?? null;
    if (raw === null) return null;
    const entry = parseEntry(raw);
    if (!entry) storage?.removeItem(key);
    return entry;
  } catch {
    return null;
  }
}

export function writeCache(storage: Storage | null, key: string, { fetchedAt, data }: CachedEntry) {
  try {
    storage?.setItem(key, JSON.stringify({ v: VERSION, fetchedAt, data }));
  } catch {
    // Cheio, indisponível ou dado que não vira JSON: segue sem cache.
  }
}

function removeCacheKeys(storage: Storage | null, shouldRemove: (key: string) => boolean) {
  try {
    if (!storage) return;
    // Junta as chaves antes: remover durante a varredura mudaria os índices.
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(PREFIX) && shouldRemove(key)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Storage indisponível: não há o que apagar.
  }
}

export function removeOtherUsersCache(storage: Storage | null, userId: string) {
  const own = cacheKey(userId, "");
  removeCacheKeys(storage, (key) => !key.startsWith(own));
}

export function clearAllCache(storage: Storage | null) {
  removeCacheKeys(storage, () => true);
}
