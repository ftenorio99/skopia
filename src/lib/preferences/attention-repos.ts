// Repositórios que a Central de Atenção acompanha (SPEC-85). Funções puras, sem `server-only`:
// o formulário de /settings e o servidor usam as mesmas regras.

export const MAX_ATTENTION_REPOS = 10;

// Regras de nome do GitHub: dono com letras, números e hífen (até 39, sem começar com hífen);
// repositório com letras, números, `.`, `_` e `-` (até 100), nunca `.` ou `..`. As mesmas da
// consulta do servidor (src/lib/github/attention-query.ts).
const REPO_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;
const GITHUB_URL = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+)\/([^/\s?#]+)(?:[/?#].*)?$/i;

export function isAttentionRepo(value: unknown): value is string {
  if (typeof value !== "string" || !REPO_PATTERN.test(value)) return false;
  const name = value.split("/")[1];
  return name !== "." && name !== "..";
}

/** Lista guardada no banco: até 10 `dono/nome` válidos, sem repetidos. */
export function isAttentionRepoList(value: unknown): value is string[] {
  if (!Array.isArray(value) || value.length > MAX_ATTENTION_REPOS) return false;
  if (!value.every(isAttentionRepo)) return false;
  return new Set(value.map((repo) => repo.toLowerCase())).size === value.length;
}

// `https://github.com/dono/nome/...` (com ou sem `https://`, com `.git`) vira `dono/nome`.
function normalizeLine(line: string): string {
  const match = GITHUB_URL.exec(line);
  if (!match) return line;
  return `${match[1]}/${match[2].replace(/\.git$/i, "")}`;
}

export type AttentionReposResult = { ok: true; value: string[] } | { ok: false; reason: string };

/** Texto do campo, um repositório por linha: linhas vazias e espaços nas pontas não contam. */
export function parseAttentionReposText(text: string): AttentionReposResult {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map(normalizeLine);

  if (lines.length > MAX_ATTENTION_REPOS) {
    return {
      ok: false,
      reason: `a Central de Atenção acompanha no máximo ${MAX_ATTENTION_REPOS} repositórios`,
    };
  }

  const seen = new Set<string>();
  for (const line of lines) {
    if (!isAttentionRepo(line)) {
      return {
        ok: false,
        reason: `o repositório "${String(line).slice(0, 60)}" não está no formato dono/nome`,
      };
    }
    const key = line.toLowerCase();
    if (seen.has(key)) {
      return { ok: false, reason: `o repositório "${line}" aparece mais de uma vez` };
    }
    seen.add(key);
  }
  return { ok: true, value: lines };
}
