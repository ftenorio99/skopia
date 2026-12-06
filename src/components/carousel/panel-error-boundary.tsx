"use client";

import { Component, Fragment, type ErrorInfo, type ReactNode } from "react";

export type PanelErrorBoundaryProps = {
  panelId: string;
  panelTitle: string;
  children: ReactNode;
};

type PanelErrorBoundaryState = {
  hasError: boolean;
  retryCount: number;
};

const RETRY_BUTTON_CLASS =
  "min-h-11 rounded-base bg-primary px-5 text-sm font-semibold text-primary-foreground transition-transform duration-150 hover:opacity-90 hover:shadow-primary-hover active:scale-[0.96] motion-reduce:transition-none focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring";

// ErrorBoundary individual por painel do carrossel (SPEC-50): isola falhas de renderização React
// num único painel, registra o erro técnico no console com `panelId` e exibe um fallback calmo
// no padrão Cabine com recuperação em um toque.
export class PanelErrorBoundary extends Component<
  PanelErrorBoundaryProps,
  PanelErrorBoundaryState
> {
  state: PanelErrorBoundaryState = {
    hasError: false,
    retryCount: 0,
  };

  static getDerivedStateFromError(): Pick<PanelErrorBoundaryState, "hasError"> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(
      `[PanelErrorBoundary] Erro ao renderizar o painel "${this.props.panelId}"`,
      error,
      errorInfo.componentStack,
    );
  }

  handleReset = (): void => {
    this.setState((prev) => ({
      hasError: false,
      retryCount: prev.retryCount + 1,
    }));
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return <Fragment key={this.state.retryCount}>{this.props.children}</Fragment>;
    }

    return (
      <section
        aria-label={this.props.panelTitle}
        className="relative flex h-full flex-col items-center justify-center overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]"
      >
        <div
          role="alert"
          className="flex w-full max-w-sm flex-col items-start gap-4 rounded-card border border-border bg-card p-6"
        >
          <p className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
            {this.props.panelTitle}
          </p>
          <div className="flex flex-col gap-1.5">
            <h2 className="text-base font-semibold text-destructive">
              Erro ao exibir este painel.
            </h2>
            <p className="text-sm text-muted-foreground">
              Os outros painéis continuam funcionando normalmente.
            </p>
          </div>
          <button type="button" onClick={this.handleReset} className={RETRY_BUTTON_CLASS}>
            Tentar novamente
          </button>
        </div>
      </section>
    );
  }
}
