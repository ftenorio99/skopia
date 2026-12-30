// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/alert-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; sem `backdrop-filter`, com fundo sólido; sem o botão de fechar em inglês; o
// ícone vem de fora; o brilho da borda é o `pulse-glow` do kit.
import type { ComponentProps, ReactNode } from "react";

export function Alert({
  icon,
  className = "",
  children,
  ...props
}: ComponentProps<"div"> & { icon: ReactNode }) {
  return (
    <div
      role="alert"
      data-slot="alert"
      className={`gl-alert gl-pulse-glow ${className}`}
      {...props}
    >
      <span aria-hidden="true" className="gl-icon-box">
        {icon}
      </span>
      <div className="gl-alert-body">{children}</div>
    </div>
  );
}

export function AlertTitle(props: ComponentProps<"p">) {
  return <p data-slot="alert-title" className="gl-alert-title" {...props} />;
}

export function AlertDescription(props: ComponentProps<"p">) {
  return <p data-slot="alert-description" className="gl-alert-description" {...props} />;
}
