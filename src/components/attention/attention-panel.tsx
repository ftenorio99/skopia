"use client";

import Link from "next/link";
import { useState } from "react";

import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { AttentionFetchError, AttentionUnauthorizedError } from "@/lib/attention/fetch-attention";
import { getAttentionSource } from "@/lib/attention/source";
import {
  ATTENTION_FILTERS,
  filterAttention,
  paginateAttention,
  repoNamer,
  summarizeAttention,
  truncatedRepos,
  unreachableLabel,
  unreachableRepos,
  type AttentionFilter,
} from "@/lib/attention/view";
import {
  AGENDA_CONTROL_CLASS,
  TASKS_SIDE_CLASS,
  V2_GHOST_LINK_CLASS,
} from "@/lib/cabine-v2/classes";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { AttentionEmpty } from "./attention-empty";
import { AttentionFilters } from "./attention-filters";
import { AttentionList } from "./attention-list";
import { AttentionSummaryBlock } from "./attention-summary";

const TIME_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

// Falha da busca: a mensagem, a ação e se ela é de configuração (token ausente ou recusado),
// que sem retrato ocupa o lugar da lista (SPEC-86, seção 7).
export type AttentionFailure = {
  message: string | null;
  action: "login" | "retry" | null;
  setup: boolean;
};

export const NOT_CONFIGURED_MESSAGE =
  "O token de leitura do GitHub não está configurado no servidor.";
export const REFUSED_MESSAGE = "O GitHub recusou o token de leitura. Troque o token no servidor.";

const FETCH_FAILURES: Record<string, Omit<AttentionFailure, "setup">> = {
  unavailable: { message: "O GitHub não respondeu.", action: "retry" },
  invalid_response: { message: "Resposta inesperada do GitHub.", action: "retry" },
  invalid_body: { message: "Resposta inesperada do GitHub.", action: "retry" },
  invalid_request: { message: "Revise os repositórios nas Configurações.", action: null },
};

export function describeAttentionFailure(error: Error): AttentionFailure {
  if (error instanceof UnauthorizedError) {
    return error instanceof AttentionUnauthorizedError && error.origin === "integration"
      ? { message: REFUSED_MESSAGE, action: null, setup: true }
      : { message: "Sessão encerrada.", action: "login", setup: false };
  }
  if (error instanceof AttentionFetchError) {
    if (error.code === "not_configured") {
      return { message: NOT_CONFIGURED_MESSAGE, action: null, setup: true };
    }
    if (error.code === "rate_limited") {
      // Sem botão: o runtime tenta de novo no próximo intervalo.
      const message =
        error.retryAt === null
          ? "Limite do GitHub atingido."
          : `Limite do GitHub atingido. Volta às ${TIME_FORMAT.format(error.retryAt)}.`;
      return { message, action: null, setup: false };
    }
    const known = FETCH_FAILURES[error.code];
    if (known) return { ...known, setup: false };
  }
  return { message: null, action: "retry", setup: false };
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={direction === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

function PageButton({
  label,
  direction,
  disabled,
  onClick,
}: {
  label: string;
  direction: "left" | "right";
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={AGENDA_CONTROL_CLASS}
    >
      <Chevron direction={direction} />
    </button>
  );
}

// Painel Central de Atenção (SPEC-86): uma tela sem rolagem, no esqueleto do Painel Tarefas.
// `repos` vem do servidor (preferências, SPEC-85); o token fica no servidor.
export function AttentionPanel({ repos }: { repos: readonly string[] }) {
  const { refresh, ...snapshot } = useSource(getAttentionSource(repos));
  const { data, error } = snapshot;
  const [view, setView] = useState<{ filter: AttentionFilter; page: number }>({
    filter: "attention",
    page: 1,
  });

  const failure = error ? describeAttentionFailure(error) : null;
  const noRepos = repos.length === 0 || data?.repos.length === 0;
  // Token ausente ou recusado sem retrato guardado: a mensagem ocupa o lugar da lista.
  const setupProblem = !noRepos && !data && failure?.setup ? failure.message : null;
  const items = !noRepos && data ? data.items : null;

  const current = ATTENTION_FILTERS.find((filter) => filter.id === view.filter)!;
  const page = paginateAttention(items ? filterAttention(items, view.filter) : [], view.page);
  // A lista encolheu: guarda a última página que existe (ajuste de estado durante o render).
  if (items && page.page !== view.page) setView({ ...view, page: page.page });

  const summary = items ? summarizeAttention(items) : null;
  const counts = items
    ? {
        attention: summary!.total,
        in_progress: filterAttention(items, "in_progress").length,
        done: filterAttention(items, "done").length,
      }
    : null;
  const repoName = repoNamer(data?.repos ?? []);
  const unreachable = data && !noRepos ? unreachableRepos(data.repos) : [];
  const truncated = data && !noRepos ? truncatedRepos(data.repos) : [];
  // Recalculado a cada render, que acontece pelo menos a cada busca (como em Tarefas).
  const now = new Date().getTime();
  const footerMessage = failure?.message && !setupProblem ? failure.message : null;

  let list;
  if (noRepos) {
    list = (
      <AttentionEmpty kind="setup" message="Escolha os repositórios que a Central acompanha." />
    );
  } else if (setupProblem) {
    list = <AttentionEmpty kind="problem" message={setupProblem} />;
  } else if (items && page.items.length === 0) {
    list = <AttentionEmpty kind="clear" message={current.empty} hint={current.hint} />;
  } else {
    list = <AttentionList items={page.items} repoName={repoName} now={now} />;
  }

  return (
    <div
      className={`relative flex h-full flex-col justify-center overflow-hidden ${PANEL_FRAME_CLASS}`}
    >
      <h2 className="sr-only">Atenção</h2>
      {/* Paisagem: coluna lateral (resumo e filtros) à esquerda e lista com a barra de baixo à
          direita. Retrato: tudo empilhado (SPEC-86, docs/design.md "Painel Central de Atenção"). */}
      <div
        data-testid="attention-layout"
        className="mx-auto grid max-h-104 min-h-0 w-full max-w-6xl flex-1 grid-cols-[clamp(15rem,32cqw,17rem)_minmax(0,1fr)] grid-rows-[auto_auto] content-center gap-x-4 gap-y-1.5 [container-type:size] [grid-template-areas:'side_list'_'side_foot'] ambient:gap-x-6 portrait:max-h-160 portrait:grid-cols-1 portrait:grid-rows-[auto_auto_auto] portrait:gap-y-2 portrait:[grid-template-areas:'side'_'list'_'foot']"
      >
        <div
          data-testid="attention-side"
          className={`${TASKS_SIDE_CLASS} self-center [grid-area:side] portrait:self-start`}
        >
          <AttentionSummaryBlock summary={summary} />
          <AttentionFilters
            current={view.filter}
            counts={counts}
            onChange={(filter) => setView({ filter, page: 1 })}
          />
        </div>

        <div data-testid="attention-list" className="min-w-0 self-end [grid-area:list]">
          {list}
        </div>

        <div
          data-testid="attention-footer"
          className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 self-start [grid-area:foot]"
        >
          {page.pageCount > 1 && (
            <div className="flex shrink-0 items-center gap-1">
              <PageButton
                label="Página anterior"
                direction="left"
                disabled={page.page === 1}
                onClick={() => setView({ ...view, page: page.page - 1 })}
              />
              <span className="font-mono text-xs whitespace-nowrap text-v2-muted tabular-nums">
                {page.page} de {page.pageCount}
              </span>
              <PageButton
                label="Próxima página"
                direction="right"
                disabled={page.page === page.pageCount}
                onClick={() => setView({ ...view, page: page.page + 1 })}
              />
            </div>
          )}
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-x-2">
            {unreachable.length > 0 && (
              <span
                role="note"
                aria-label={`${unreachableLabel(unreachable.length)}: ${unreachable.join(", ")}`}
                title={unreachable.join(", ")}
                className="text-xs whitespace-nowrap text-v2-muted"
              >
                {unreachableLabel(unreachable.length)}
              </span>
            )}
            {truncated.length > 0 && (
              <span
                role="note"
                title={truncated.join(", ")}
                className="min-w-0 truncate text-xs text-v2-muted"
              >
                Lista cortada em {truncated.map(repoName).join(", ")}
              </span>
            )}
            <SourceStatus snapshot={snapshot} palette="v2" />
            {footerMessage && (
              <p role="alert" className="min-w-0 text-xs text-v2-danger">
                {footerMessage}
              </p>
            )}
            {failure?.action === "login" && (
              <Link href="/login" className={`${V2_GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            )}
            {failure?.action === "retry" && (
              <button
                type="button"
                onClick={refresh}
                className={`${V2_GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
              >
                Tentar de novo
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
