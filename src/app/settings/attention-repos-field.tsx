"use client";

import { useEffect, useMemo, useState } from "react";

import {
  fetchTokenRepositories,
  type TokenRepositoriesFailure,
  type TokenRepositoryView,
} from "@/lib/attention/fetch-repositories";
import { MAX_ATTENTION_REPOS } from "@/lib/preferences/attention-repos";

import {
  CONTROL_CLASS,
  FIELD_LABEL_CLASS,
  INPUT_CLASS,
  SMALL_BUTTON_CLASS,
} from "./settings-classes";

// Escolha dos repositórios da Central de Atenção em /settings (SPEC-91): a lista dos
// repositórios que o token de leitura enxerga, com caixas de marcar, e o campo de texto da
// SPEC-85 como reserva. Nada grava sozinho: vale o "Salvar" do formulário.

export const FAILURE_MESSAGES: Record<TokenRepositoriesFailure | "empty", string> = {
  not_configured: "O token de leitura do GitHub não está configurado no servidor.",
  unauthorized: "O GitHub recusou o token de leitura.",
  rate_limited: "Limite do GitHub atingido. Tente de novo mais tarde.",
  unavailable: "O GitHub não respondeu.",
  session: "Sessão encerrada.",
  empty: "O token não enxerga nenhum repositório.",
};

/** Mais repositórios que isso na lista: aparece o filtro. */
export const FILTER_THRESHOLD = 10;

type Row = { fullName: string; private: boolean; archived: boolean; outside: boolean };

const keyOf = (fullName: string) => fullName.trim().toLowerCase();

function textLines(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Linhas da lista: os já escolhidos no topo (inclusive os fora do token), depois o resto. */
export function buildRows(saved: readonly string[], token: readonly TokenRepositoryView[]): Row[] {
  const byKey = new Map(token.map((repo) => [keyOf(repo.fullName), repo]));
  const rows: Row[] = [];
  const placed = new Set<string>();
  for (const name of saved) {
    const key = keyOf(name);
    if (placed.has(key)) continue;
    placed.add(key);
    const repo = byKey.get(key);
    rows.push(
      repo
        ? {
            fullName: repo.fullName,
            private: repo.private,
            archived: repo.archived,
            outside: false,
          }
        : { fullName: name, private: false, archived: false, outside: true },
    );
  }
  for (const repo of token) {
    const key = keyOf(repo.fullName);
    if (placed.has(key)) continue;
    placed.add(key);
    rows.push({
      fullName: repo.fullName,
      private: repo.private,
      archived: repo.archived,
      outside: false,
    });
  }
  return rows;
}

type Load =
  | { status: "loading" }
  | { status: "ready"; repos: TokenRepositoryView[]; truncated: boolean }
  | { status: "failed"; reason: TokenRepositoriesFailure | "empty" };

/** Nome acessível da caixa: o repositório e os selos ("dono/nome, privado"). */
function rowLabel(row: Row) {
  return [
    row.fullName,
    row.private && "privado",
    row.archived && "arquivado",
    row.outside && "sem acesso pelo token",
  ]
    .filter(Boolean)
    .join(", ");
}

function Badge({ children }: { children: string }) {
  return (
    <span className="shrink-0 rounded-full px-2 text-xs text-v2-muted inset-ring-1 inset-ring-v2-border">
      {children}
    </span>
  );
}

export function AttentionReposField({ saved }: { saved: readonly string[] }) {
  // A ordem da lista parte do que estava salvo ao abrir a página, para não pular ao marcar.
  const [initial] = useState(() => [...saved]);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [mode, setMode] = useState<"list" | "text">("list");
  const [selected, setSelected] = useState<string[]>(() => [...saved]);
  const [text, setText] = useState(() => saved.join("\n"));
  const [filter, setFilter] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchTokenRepositories(controller.signal).then(
      (result) => {
        if (!result.ok) {
          setLoad({ status: "failed", reason: result.reason });
          setMode("text");
        } else if (result.repos.length === 0) {
          setLoad({ status: "failed", reason: "empty" });
          setMode("text");
        } else {
          setLoad({ status: "ready", repos: result.repos, truncated: result.truncated });
        }
      },
      () => {
        // Busca cancelada ao sair da página: nada a fazer.
      },
    );
    return () => controller.abort();
  }, []);

  const rows = useMemo(
    () => (load.status === "ready" ? buildRows(initial, load.repos) : []),
    [load, initial],
  );
  const selectedKeys = new Set(selected.map(keyOf));
  const atLimit = selectedKeys.size >= MAX_ATTENTION_REPOS;
  const query = filter.trim().toLowerCase();

  function toggle(fullName: string) {
    const key = keyOf(fullName);
    setSelected((current) =>
      current.some((name) => keyOf(name) === key)
        ? current.filter((name) => keyOf(name) !== key)
        : [...current, fullName],
    );
  }

  function toText() {
    setText(selected.join("\n"));
    setMode("text");
  }

  function toList() {
    setSelected(textLines(text));
    setMode("list");
  }

  if (load.status === "loading") {
    return (
      <div className="flex flex-col gap-2 rounded-v2-card border border-v2-border bg-v2-surface p-3">
        {/* Salvar antes de a lista chegar mantém o que já estava salvo. */}
        <input type="hidden" name="attentionReposMode" value="list" />
        {selected.map((name) => (
          <input key={name} type="hidden" name="attentionRepos" value={name} />
        ))}
        <p role="status" className="text-sm text-v2-muted">
          Carregando repositórios do token…
        </p>
      </div>
    );
  }

  if (mode === "text") {
    return (
      <div className="flex flex-col gap-2 rounded-v2-card border border-v2-border bg-v2-surface p-3">
        <input type="hidden" name="attentionReposMode" value="text" />
        {load.status === "failed" && (
          <p data-testid="attention-repos-reason" className="text-sm text-v2-muted">
            {FAILURE_MESSAGES[load.reason]}
          </p>
        )}
        <label htmlFor="attention-repos" className={FIELD_LABEL_CLASS}>
          Repositórios (um por linha, dono/nome)
        </label>
        <textarea
          id="attention-repos"
          name="attentionReposText"
          rows={4}
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-describedby="attention-repos-help"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="ftenorio99/skopia"
          className={`${INPUT_CLASS} min-h-24 resize-y py-2 font-mono`}
        />
        <p id="attention-repos-help" className="text-xs text-v2-muted">
          Até {MAX_ATTENTION_REPOS}. O token de leitura fica no servidor.
        </p>
        {load.status === "ready" && (
          <button type="button" onClick={toList} className={`${SMALL_BUTTON_CLASS} self-start`}>
            Escolher da lista
          </button>
        )}
      </div>
    );
  }

  const repos = load.status === "ready" ? load : null;
  return (
    <div className="flex flex-col gap-2 rounded-v2-card border border-v2-border bg-v2-surface p-3">
      <input type="hidden" name="attentionReposMode" value="list" />
      {repos && repos.repos.length > FILTER_THRESHOLD && (
        <div className="flex flex-col gap-1">
          <label htmlFor="attention-repos-filter" className={FIELD_LABEL_CLASS}>
            Filtrar repositórios
          </label>
          <input
            id="attention-repos-filter"
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={INPUT_CLASS}
          />
        </div>
      )}
      <fieldset aria-describedby="attention-repos-count attention-repos-limit" className="min-w-0">
        <legend className={FIELD_LABEL_CLASS}>Repositórios acompanhados</legend>
        <ul className="mt-1 flex max-h-72 flex-col gap-0.5 overflow-y-auto">
          {rows.map((row) => {
            const checked = selectedKeys.has(keyOf(row.fullName));
            const hidden = query !== "" && !row.fullName.toLowerCase().includes(query);
            return (
              <li key={row.fullName} hidden={hidden}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-v2-control px-2 has-[:checked]:bg-v2-control has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-v2-focus">
                  <input
                    type="checkbox"
                    name="attentionRepos"
                    value={row.fullName}
                    checked={checked}
                    disabled={!checked && atLimit}
                    onChange={() => toggle(row.fullName)}
                    aria-label={rowLabel(row)}
                    className={`${CONTROL_CLASS} shrink-0`}
                  />
                  <span className="min-w-0 flex-1 font-mono text-sm break-all text-v2-foreground">
                    {row.fullName}
                  </span>
                  {row.private && <Badge>privado</Badge>}
                  {row.archived && <Badge>arquivado</Badge>}
                  {row.outside && <Badge>sem acesso pelo token</Badge>}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <p id="attention-repos-count" className="text-xs text-v2-muted">
        {selectedKeys.size} de {MAX_ATTENTION_REPOS} escolhidos
      </p>
      <p id="attention-repos-limit" className="text-xs text-v2-muted">
        {atLimit
          ? `Limite de ${MAX_ATTENTION_REPOS} atingido. Desmarque um para escolher outro.`
          : "O token de leitura fica no servidor."}
      </p>
      {repos?.truncated && (
        <p className="text-xs text-v2-muted">
          Mostrando os 100 com atividade mais recente. Use &quot;Digitar a lista&quot; para os
          outros.
        </p>
      )}
      <button type="button" onClick={toText} className={`${SMALL_BUTTON_CLASS} self-start`}>
        Digitar a lista
      </button>
    </div>
  );
}
