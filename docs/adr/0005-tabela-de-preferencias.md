# ADR 0005: tabela de preferências do usuário

**Status:** proposto · **Data:** 2026-11-25 · **Origem:** issue #10

## Contexto
O F12 do PRD pede que as preferências fiquem "só no servidor". A #10 traz as primeiras (tema, cor de ação e painéis), e as próximas issues vão acrescentar outras: local do clima (#13), relógios (#12), modo noturno (#14) e produtividade (M4). Na triagem, o usuário pediu que um valor guardado que o app não reconhece apareça como erro na tela, explicando o que aconteceu, em vez de quebrar a página ou cair no padrão em silêncio. O ADR 0002 define Postgres com Drizzle como camada de dados.

## Decisão
- Uma tabela `user_preferences`, com uma linha por usuário (`user_id` como chave primária, ligada a `user.id` com `on delete cascade`) e **uma coluna por preferência**, todas nuláveis. Nulo quer dizer "nunca escolhido" e vale o padrão, sem erro.
- Preferências de opção fechada (tema, cor) ficam em `text`, sem `enum` nem `check` no banco. A validação é do código (`src/lib/preferences/`), que trata valor desconhecido como inválido: usa o padrão daquele campo e expõe o campo em `invalid`, para a interface mostrar o alerta.
- Preferências estruturadas (configuração dos painéis) ficam em `jsonb`, validadas pela forma ao ler.
- Ausência de linha equivale a todos os padrões. A gravação é um `insert … on conflict (user_id) do update`.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| `pgEnum` ou `check` por coluna | Recusaria o valor no banco, sem chegar ao alerta pedido, e cada opção nova exigiria migração |
| Uma coluna `jsonb` única com todas as preferências | Esconde o esquema, dificulta migrar uma preferência isolada e mistura erros de campos diferentes |
| Tabela chave-valor (`user_id`, `key`, `value`) | Perde os tipos do Drizzle e espalha a validação; com um usuário único, o ganho de flexibilidade não compensa |
| Colunas no próprio `user` | A tabela pertence ao Better Auth (ADR 0002) e só muda junto com ele |
| `localStorage` ou cookie | O PRD pede preferências só no servidor |

## Consequências
- Cada preferência nova entra como coluna nulável nova numa migração do Drizzle, sem dado a migrar, e com o padrão e a validação em `src/lib/preferences/`.
- Opção nova de uma preferência existente não exige migração; opção removida passa a gerar o alerta até o usuário salvar de novo.
- O banco aceita qualquer texto nessas colunas: o código é a única barreira de validação, e a gravação valida a entrada antes de chegar à tabela.
