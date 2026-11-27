// Relógio de minuto do modo noturno (SPEC-25). O servidor não conhece o fuso do aparelho, então
// o primeiro retrato do cliente vem daqui e o servidor devolve nulo, sem divergência de hidratação.

let current: Date | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function schedule() {
  if (timer !== undefined) clearTimeout(timer);
  const now = current ?? new Date();
  const msToNextMinute = 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds());
  timer = setTimeout(tick, msToNextMinute);
}

function tick() {
  current = new Date();
  for (const listener of listeners) listener();
  schedule();
}

export function subscribe(listener: () => void) {
  if (current === null) current = new Date();
  listeners.add(listener);
  if (listeners.size === 1) schedule();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearTimeout(timer);
      timer = undefined;
      // Sem assinantes, o relógio não pode envelhecer: a próxima montagem lê a hora nova.
      current = null;
    }
  };
}

export function getSnapshot(): Date {
  if (current === null) current = new Date();
  return current;
}

export function getServerSnapshot(): Date | null {
  return null;
}

// Só para os testes: esquece o relógio e os assinantes entre um caso e outro.
export function resetNightModeClock() {
  current = null;
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  listeners.clear();
}
