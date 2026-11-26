# ADR 0007: Respostas dos route handlers de integração, com o "sem autorização" separado por origem

**Status:** proposto · **Data:** 2026-11-26 · **Origem:** issue #15

## Contexto
O ADR 0006 manda o navegador chegar a cada integração por um route handler do skopia, protegido pelo `src/proxy.ts` e pelo `requireSession()`. O cliente do kairo (SPEC-11) traduz as falhas num `KairoError` com código. O runtime do ADR 0004 roda no navegador e trata `401`/`403` como "sem autorização": a fonte para de buscar sozinha até o usuário pedir uma nova busca. Há duas causas bem diferentes para esse estado: a sessão do skopia acabou (o usuário precisa entrar de novo) ou a integração recusou o segredo do servidor (o dono precisa trocar o token e reiniciar o app). O painel Tarefas (#15) é o primeiro a ler uma integração, e a Agenda (#12), o Hoje (#13) e as integrações seguintes vão repetir o mesmo caminho.

## Decisão
- Todo route handler de integração responde o dado em `200` e, na falha, um JSON `{ "error": "<código>" }` com `Cache-Control: no-store`, sem o segredo, sem a mensagem da integração e sem o corpo dela.
- Status por causa:

  | Causa | Status | `error` |
  |---|---|---|
  | Sem sessão do skopia (proxy ou `requireSession()`) | `401` | `unauthorized` |
  | A integração recusou o segredo do servidor | `403` | `<integração>_unauthorized` (ex.: `kairo_unauthorized`) |
  | Integração sem configuração no servidor | `503` | `<integração>_not_configured` |
  | Limite da integração | `429` | `<integração>_rate_limited` |
  | Integração fora do ar, tempo limite ou resposta fora do contrato | `502` | `<integração>_unavailable` ou `<integração>_invalid_response` |
  | Erro inesperado do próprio skopia | `500` | `internal` |

- A função de busca da fonte, no navegador, lê o `error` das respostas `401` e `403` e lança um erro que estende o `UnauthorizedError` do runtime, com a origem (`session` ou `integration`). O runtime continua vendo "sem autorização" nos dois casos, sem mudança, e o painel escolhe a mensagem pela origem. As outras falhas viram um erro com o código, mostrado pelo painel no estado "erro".

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Responder `401` nas duas causas | O painel não saberia se pede login ou troca de token. |
| Tratar o token recusado como erro comum (`502`) | O runtime tentaria de novo a cada intervalo com um token que não vai passar, gastando o limite da integração, e a F11 pede o estado "sem autorização". |
| Repassar o status e o corpo da integração | Mistura o contrato da integração com o do skopia e pode levar texto da integração para o navegador. |
| Mudar o runtime para guardar a origem no próprio estado | Mexe no contrato do ADR 0004 para uma diferença que só o painel precisa mostrar. |

## Consequências
- Cada integração nova acrescenta os próprios códigos com o prefixo dela e segue a tabela.
- A busca de cada fonte de integração usa uma função que lê o `error` (não o `fetchJson` puro), em `src/lib/<domínio>/`.
- O `requireSession()` lança um erro; o route handler o captura e responde `401` `unauthorized`, como faria o proxy.
