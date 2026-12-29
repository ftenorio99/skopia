// Copiado do Evangelion UI (https://www.ff.bio/ui/evangelion), arquivo `sfx.ts`, licença MIT (LICENSE.txt
// nesta pasta). Mudanças do Skopia: sem o sinal `cut`, no contexto de áudio que o Skopia já desbloqueia no toque; quem chama decide
// se o som está ligado (preferência "Visual e som").
import { getRunningAudioContext } from "@/lib/productivity/alerts";

type SfxKind = "click" | "select" | "confirm" | "alert";

export async function playSfx(kind: SfxKind): Promise<boolean> {
  const ctx = await getRunningAudioContext();
  if (!ctx) return false;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "click") {
      osc.type = "square";
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.032);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      osc.start(now);
      osc.stop(now + 0.04);
    } else if (kind === "select") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1240, now);
      osc.frequency.setValueAtTime(1560, now + 0.028);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (kind === "confirm") {
      osc.type = "square";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1320, now + 0.045);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.12);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.setValueAtTime(480, now + 0.06);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    }
    return true;
  } catch {
    return false;
  }
}
