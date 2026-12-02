// Deduplicação atômica entre abas e recargas (SPEC-38, A1) e propagação de estado via
// BroadcastChannel. Não promete entrega exactly-once diante de falhas arbitrárias do navegador.
import type { ProductivitySnapshot, TimerKind } from "./types";

export const MAX_STORED_ALERTS = 20;
const STORAGE_PREFIX = "skopia:productivity-alerts:";
const SYNC_CHANNEL_NAME = "skopia:productivity-sync";

export function buildAlertEventId(userId: string, kind: TimerKind, endsAt: string): string {
  return `${userId}:${kind}:${endsAt}`;
}

export type LockManagerLike = {
  request: <T>(
    name: string,
    options: { mode: "exclusive"; ifAvailable: boolean },
    callback: (lock: unknown | null) => Promise<T>,
  ) => Promise<T>;
};

export type ClaimAlertOptions = {
  userId: string;
  eventId: string;
  locks?: LockManagerLike | null;
  storage?: Storage | null;
  memorySet?: Set<string>;
};

const fallbackMemory = new Set<string>();

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

function readStoredIds(storage: Storage | null | undefined, userId: string): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string");
  } catch {
    return [];
  }
}

function writeStoredId(storage: Storage | null | undefined, userId: string, eventId: string): void {
  if (!storage) return;
  try {
    const existing = readStoredIds(storage, userId);
    if (existing.includes(eventId)) return;
    const next = [...existing, eventId].slice(-MAX_STORED_ALERTS);
    storage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // Modo privado restrito ou cota excedida: o Set em memória evita repetição na aba atual.
  }
}

function defaultLocks(): LockManagerLike | null {
  if (typeof navigator === "undefined" || !("locks" in navigator)) return null;
  const locks = navigator.locks as LockManagerLike | undefined;
  return locks && typeof locks.request === "function" ? locks : null;
}

function defaultStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function claimLocally(
  userId: string,
  eventId: string,
  storage: Storage | null,
  memorySet: Set<string>,
): boolean {
  if (memorySet.has(eventId)) return false;
  if (readStoredIds(storage, userId).includes(eventId)) {
    memorySet.add(eventId);
    return false;
  }
  memorySet.add(eventId);
  writeStoredId(storage, userId, eventId);
  return true;
}

// Adquire exclusividade via Web Locks API (ifAvailable: true) e persiste a identidade antes de
// liberar o lock e antes de disparar os efeitos. Sem navigator.locks, degrada para localStorage + Set.
export async function claimAlertEmission({
  userId,
  eventId,
  locks = defaultLocks(),
  storage = defaultStorage(),
  memorySet = fallbackMemory,
}: ClaimAlertOptions): Promise<boolean> {
  if (memorySet.has(eventId)) return false;

  if (!locks) {
    return claimLocally(userId, eventId, storage, memorySet);
  }

  try {
    return await locks.request(
      `skopia:alert:${eventId}`,
      { mode: "exclusive", ifAvailable: true },
      async (lock) => {
        if (!lock) return false;
        return claimLocally(userId, eventId, storage, memorySet);
      },
    );
  } catch {
    return claimLocally(userId, eventId, storage, memorySet);
  }
}

export type ProductivitySyncMessage = {
  type: "snapshot";
  userId: string;
  snapshot: ProductivitySnapshot;
};

// BroadcastChannel sincroniza apenas abas do mesmo navegador/origem, nunca dispositivos distintos.
export function publishProductivitySync(userId: string, snapshot: ProductivitySnapshot): void {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    const message: ProductivitySyncMessage = { type: "snapshot", userId, snapshot };
    channel.postMessage(message);
    channel.close();
  } catch {
    // Sem suporte ou canal indisponível: cada aba sincroniza via servidor.
  }
}

export function subscribeProductivitySync(
  userId: string,
  onSnapshot: (snapshot: ProductivitySnapshot) => void,
): () => void {
  if (typeof BroadcastChannel === "undefined") return () => {};
  try {
    const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    const handler = (event: MessageEvent<unknown>) => {
      const data = event.data as Partial<ProductivitySyncMessage> | null;
      if (data?.type === "snapshot" && data.userId === userId && data.snapshot) {
        onSnapshot(data.snapshot);
      }
    };
    channel.addEventListener("message", handler);
    return () => {
      channel.removeEventListener("message", handler);
      channel.close();
    };
  } catch {
    return () => {};
  }
}
