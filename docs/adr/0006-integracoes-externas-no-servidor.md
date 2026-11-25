# ADR 0006: Integrações externas chamadas pelo servidor, com o segredo no ambiente

**Status:** proposto · **Data:** 2026-11-25 · **Origem:** issue #11

## Contexto
O kairo (agenda e tarefas, F1, F3 e F4) é a primeira integração externa do skopia com segredo: um token de API enviado como `Authorization: Bearer`. Depois dele vêm o Home Assistant (F13), o GitHub (F14) e o Spotify (F8). O PRD diz que "nenhum segredo vai para o navegador" e que o servidor guarda cifrados os segredos das integrações. O levantamento (`docs/levantamento/reaproveitamento.md`) pede os segredos de integração "no ambiente do servidor quando possível", com usuário único. O ADR 0002 mantém `DATABASE_URL` e `BETTER_AUTH_SECRET` só no ambiente e conecta ao banco só na primeira chamada, para o `next build` e os testes rodarem sem a variável. O runtime do ADR 0004 roda no navegador e trata `401`/`403` como "sem autorização".

## Decisão
- Cada integração com segredo tem um cliente em `src/lib/<integração>/`, marcado com `import "server-only"`, que só o servidor importa. Os tipos das respostas ficam num `types.ts` sem esse import, para os componentes do navegador usarem.
- O endereço e o segredo vêm de variáveis de ambiente sem o prefixo `NEXT_PUBLIC_`, lidas na hora da chamada, nunca na importação. Sem elas, o app sobe e o build passa, e só a chamada falha com um erro próprio de "não configurado".
- Um segredo que o usuário consegue colar no ambiente (token fixo) não vai para o banco. A cifra no banco do PRD fica para o segredo que o servidor recebe e guarda sozinho (ex.: os tokens do OAuth do Spotify), com a chave de cifra em outra variável, como diz o ADR 0002.
- O cliente traduz as falhas da integração num erro com código (não configurado, sem autorização, limite, requisição inválida, indisponível, resposta inesperada), sem repetir a chamada sozinho. Quem repete é o runtime do ADR 0004, no intervalo da fonte.
- O navegador chega à integração por um route handler do próprio skopia, protegido pelo `src/proxy.ts` e pelo `requireSession()`, criado na issue do painel que usa o dado.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Segredo cadastrado nas configurações e cifrado no banco | Exige chave de cifra, migração e tela para um usuário único; a lista de configurações da F12 não inclui integrações. |
| Chamar a integração direto do navegador | Expõe o token no navegador, contra o PRD. |
| Ler as variáveis na importação do módulo e recusar subir sem elas | Quebra o `next build` e os testes sem a variável, como o ADR 0002 evitou para o banco. |
| Repetir a chamada no cliente depois de falha ou `429` | Duplica a política do runtime do ADR 0004 e gasta o limite da integração. |

## Consequências
- Toda integração nova com segredo segue este padrão: pasta em `src/lib/`, `server-only`, variáveis no `.env.example` (sem valor real), no `compose.yaml` e no README.
- Configurar uma integração em produção vira passo do runbook: gerar o segredo na outra ponta e cadastrá-lo nos secrets do deploy.
- O pacote `server-only` entra como dependência, e o Vitest o troca por um módulo vazio, porque os testes não rodam com a condição `react-server`.
- Trocar o segredo exige reiniciar o app, que lê o ambiente do processo.
