// Posição exibida na barra de progresso do Spotify (SPEC-66): a última posição informada pelo
// Spotify e, tocando, o tempo passado no próprio aparelho desde que essa resposta chegou. Usa só
// a diferença entre dois instantes do mesmo relógio, sem depender do relógio do servidor.
export function livePosition(
  progressMs: number,
  durationMs: number,
  fetchedAt: number | undefined,
  now: number,
  playing: boolean,
): number {
  const limit = Math.max(0, durationMs);
  const elapsed = playing && fetchedAt !== undefined ? Math.max(0, now - fetchedAt) : 0;
  return Math.min(limit, Math.max(0, progressMs + elapsed));
}

// Fração da faixa já tocada, de 0 a 1, sem dividir por zero.
export function progressFraction(positionMs: number, durationMs: number): number {
  if (durationMs <= 0) return 0;
  return Math.min(1, Math.max(0, positionMs / durationMs));
}

// "m:ss", como o painel já mostrava (SPEC-39).
export function formatTrackTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
