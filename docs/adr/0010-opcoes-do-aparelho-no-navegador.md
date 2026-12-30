# ADR 0010: opções próprias de um aparelho no localStorage

**Status:** aceito · **Data:** 2026-12-30 · **Origem:** issue #161

## Contexto
A opção "Manter tela acesa" usa a Screen Wake Lock API, e o usuário decidiu que ela vale só no aparelho em que foi ligada: o celular da mesa fica aceso, e o computador com a mesma conta, não. As preferências ficam só no servidor, uma linha por usuário (ADR 0005), e o `localStorage` guarda só cache de leitura (ADR 0004). O servidor não distingue um aparelho do outro.

## Decisão
- Uma opção que só faz sentido por aparelho fica no `localStorage`, com a chave `skopia:<opção>`, fora do prefixo `skopia:cache:`, que o logout apaga. A primeira é `skopia:keep-screen-on`.
- Todas as outras preferências continuam no servidor, pelo ADR 0005.
- Em `/settings`, essas opções ficam no cartão "Neste aparelho", fora do formulário das preferências, e valem na hora, sem "Salvar".
- Valor ausente ou desconhecido vale o padrão, sem alerta. O servidor não conhece a escolha: o HTML sai com o padrão, e o navegador o corrige depois da hidratação.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Coluna em `user_preferences` | Vale para todos os aparelhos, o contrário do que o usuário pediu |
| Tabela de aparelhos, com um identificador por navegador | Migração, cadastro e limpeza de aparelhos para uma única opção |
| Cookie | Iria ao servidor em toda requisição, que não usa a escolha |

## Consequências
- Limpar os dados do site apaga a escolha, e a opção volta ao padrão.
- A escolha é do navegador, não da conta: continua depois do logout e vale para quem entrar em seguida.
