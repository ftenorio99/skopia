// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/specialized/animated-background-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; as luzes são degradês radiais, sem `filter: blur`; sem a luz do centro; `paused`.
export function AnimatedBackground({ paused = false }: { paused?: boolean }) {
  return (
    <div aria-hidden="true" data-testid="glass-background" data-paused={paused} className="gl-bg">
      <span className="gl-orb" />
      <span className="gl-orb" />
      <span className="gl-orb" />
      <span className="gl-orb" />
    </div>
  );
}
