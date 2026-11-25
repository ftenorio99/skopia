# SPEC-10: Preferências no servidor, com tema, cor de ação e layout

**Issue:** #10 · **PRD:** F12 (item 6 do M1), F2 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** aprovada · **Atualizada em:** 2026-11-25

## Contexto
O F12 do PRD pede configurações de "tema, cor de ação e layout", guardadas "só no servidor". Hoje o tema escuro está fixo no `<html>` (`src/app/layout.tsx`), a cor de destaque é só o verde do `docs/design.md`, e a configuração dos painéis (ordem, ocultos, painel inicial) é uma constante em `src/app/panels.tsx`: a spec da #8 deixou "persistir a configuração no banco e a tela para editá-la" para esta issue. O botão "Sair" está solto no canto da página inicial "até ir para as configurações (#10)". Na triagem, o usuário respondeu que o layout tem "só uma opção por enquanto", que as cores seguem a sugestão (verde e mais 3 a 5 opções) e que um valor inválido no banco deve "mostrar um erro na tela, explicando o que acontece".

## Objetivo
O usuário escolhe tema, cor de ação e configuração dos painéis numa tela de configurações; os valores ficam numa tabela do Postgres ligada ao usuário, são aplicados já no HTML vindo do servidor e, quando um valor guardado não é reconhecido, o app usa o padrão daquele campo e mostra um erro que explica o que aconteceu.

## Comportamento esperado
| Quem | Faz | Acontece |
|---|---|---|
| Usuário com sessão, sem preferências salvas | Abre `/` | Tema escuro, cor verde, painéis na ordem do registro, abrindo no "Hoje" (como hoje), sem erro |
| Usuário | Toca em "Configurações" no canto superior direito de `/` | Vai para `/settings` |
| Usuário | Em `/settings`, escolhe tema, cor e painéis e toca em "Salvar" | O botão vira "Salvando…" e fica desabilitado; ao terminar, aparece "Preferências salvas." e a tela já usa o tema e a cor novos, sem recarregar |
| Usuário | Volta para `/` (link "Voltar") | O carrossel segue a ordem, os ocultos e o painel inicial salvos |
| Usuário | Recarrega qualquer página ou abre em outro navegador | As preferências salvas valem, porque vêm do servidor; nada vai para `localStorage` nem cookie |
| Usuário | Toca em "Sair" em `/settings` | Encerra a sessão e vai para `/login`, como hoje |
| Qualquer pessoa | Abre `/login` | Tema escuro e cor verde (padrões), sem ler preferências |
| Banco com valor não reconhecido em um campo | Usuário abre `/` ou `/settings` | O campo inválido usa o padrão, os outros campos usam o valor salvo, a tela continua utilizável e aparece um erro no topo que nomeia a preferência, diz qual padrão está em uso e como corrigir |
| Usuário | Salva em `/settings` com um campo que estava inválido | O formulário vem preenchido com o padrão no campo inválido; salvar grava valores válidos e o erro some |
| Envio adulterado (valor fora das opções) | Toca em "Salvar" | Nada é gravado; aparece "Não foi possível salvar: <motivo>." abaixo do botão |

### Opções
- **Tema** (`theme`): `dark` ("Escuro", padrão) e `light` ("Claro").
- **Cor de ação** (`accent`): `green` ("Verde", padrão), `blue` ("Azul"), `amber` ("Âmbar"), `violet` ("Violeta") e `cyan` ("Ciano"), com estes pares (contraste conferido contra `--background` e `--card` do tema; todos ≥ 4,5:1):

  | Opção | Claro | Contraste (fundo / cartão) | Escuro | Contraste (fundo / cartão) |
  |---|---|---|---|---|
  | `green` | `#007a3a` | 4,93 / 5,38 | `#00c66d` | 9,24 / 8,92 |
  | `blue` | `#1f5fc4` | 5,43 / 5,92 | `#5c9dff` | 7,68 / 7,41 |
  | `amber` | `#8a5300` | 5,72 / 6,23 | `#e8a317` | 9,62 / 9,29 |
  | `violet` | `#6b3fc4` | 6,06 / 6,60 | `#a98bff` | 7,78 / 7,51 |
  | `cyan` | `#006d80` | 5,42 / 5,91 | `#1fbfd6` | 9,42 / 9,10 |

  A opção troca `--accent` e `--ring`; nenhum outro token muda.
- **Painéis** (`panels`): ordem dos 3 painéis do registro (`today`, `agenda`, `tasks`), quais estão visíveis e o painel inicial. Padrão: `defaultPanelConfig` de `src/app/panels.tsx`.
- **Layout:** sem opção nesta issue (um layout só).

### Casos-limite
- **Linha ausente ou coluna nula:** vale o padrão daquele campo, **sem** erro. Nulo quer dizer "nunca escolhido", não inválido.
- **Valor inválido de tema ou de cor:** qualquer texto fora da lista acima (inclusive maiúsculas, como `Dark`, e espaços em volta). Vale o padrão só naquele campo, com erro.
- **Painéis inválidos:** o JSON guardado não tem a forma `{ order: string[], hidden: string[], initial: string }` (campo faltando, tipo errado, não é objeto). Vale `defaultPanelConfig`, com erro. Já um JSON com a forma certa, mas com ids desconhecidos ou repetidos, **não** é inválido: os ids são ignorados sem erro, como no CA5 da SPEC-8, e um painel do registro que a ordem não cita vai para o fim.
- **Ao salvar, painéis:** a ordem enviada precisa ter cada id do registro exatamente uma vez (nem a mais, nem a menos, nem repetido); pelo menos um painel visível; o painel inicial entre os visíveis. Fora disso, nada é gravado e o motivo aparece: "a ordem dos painéis é inválida", "deixe pelo menos um painel visível" ou "o painel inicial precisa estar visível".
- **Edição dos painéis:** "Subir" desabilitado no primeiro da lista e "Descer" desabilitado no último. Ocultar o painel que é o inicial não troca o inicial sozinho: o salvar recusa com a mensagem acima.
- **Mensagem de erro de leitura**, uma linha por campo inválido, dentro de um único `role="alert"`: `A preferência "<Tema | Cor de ação | Painéis>" tem um valor que o skopia não reconhece. Está valendo o padrão (<Escuro | Verde | ordem original, abrindo no Hoje>). Para corrigir, salve suas preferências em Configurações.`, com "Configurações" como link para `/settings`. O valor guardado não é exibido.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | A migração cria a tabela `user_preferences` (chave `user_id` → `user.id` com `on delete cascade`; `theme` e `accent` em `text` nulável; `panels` em `jsonb` nulável; `updated_at`), aplicada por `make db-migrate` em dev | db: `src/lib/preferences/store.db.test.ts` grava e lê uma linha; manual: `make db-migrate` no banco de dev |
| CA2 | Sem linha salva, ou com colunas nulas, `/` abre em tema escuro, cor verde e painéis padrão, sem `role="alert"` | unitário: `parsePreferences` com linha ausente e nulos; e2e: `e2e/preferences.spec.ts` com a tabela vazia |
| CA3 | `/settings` mostra o tema, a cor e os painéis atuais; salvar grava os três campos na linha do usuário da sessão (cria a linha se faltar, atualiza se existir, nunca duas linhas) e mostra "Preferências salvas." | db: `saveUserPreferences` cria e depois atualiza; e2e: salva e confere o texto |
| CA4 | Com `theme = light`, o HTML que o servidor entrega já tem a classe `light` no `<html>` (sem `dark`), antes de qualquer JavaScript; com `dark`, a classe `dark` | e2e: contexto com `javaScriptEnabled: false` lê a classe do `<html>` |
| CA5 | Cada cor de ação aplica, nos dois temas, os valores de `--accent` e `--ring` da tabela "Opções"; o `<html>` leva `data-accent="<opção>"` | unitário: leitura de `globals.css` confere os 10 pares; e2e: com `blue` salvo, `getComputedStyle` do `<html>` dá `--accent` `#5c9dff` no escuro e `#1f5fc4` no claro |
| CA6 | Depois de salvar, o tema e a cor novos valem na própria `/settings` sem recarregar, e `/` usa a ordem, os ocultos e o painel inicial salvos (ex.: ordem `tasks, today, agenda`, `agenda` oculto, inicial `today` → pontos "Tarefas" e "Hoje", abrindo no "Hoje") | e2e |
| CA7 | `/login` sem sessão usa tema escuro e cor verde mesmo com `light` e `blue` salvos para o usuário | e2e: contexto sem sessão |
| CA8 | Valor inválido de tema ou de cor no banco (ex.: `theme = 'sepia'`, `accent = 'Blue'`): o campo usa o padrão, o outro campo segue o valor salvo, `/` continua navegável e mostra o `role="alert"` com a linha do campo, no texto de "Casos-limite" | unitário: `parsePreferences`; e2e: grava o valor direto no banco `skopia_e2e`, abre `/` e confere o alerta, a classe e o carrossel |
| CA9 | `panels` sem a forma esperada (ex.: `'"texto"'`, `'{"order": 1}'`) usa `defaultPanelConfig` e mostra a linha "Painéis" no alerta; `panels` com a forma certa e ids desconhecidos ou repetidos não mostra alerta e ignora esses ids | unitário: `parsePreferences` com os dois casos |
| CA10 | Com um campo inválido, `/settings` vem com o padrão selecionado nesse campo; salvar grava valor válido e, depois de salvar, o alerta não aparece mais em `/settings` nem em `/` | e2e |
| CA11 | Salvar com entrada inválida ou maliciosa (ex.: `theme = "<script>alert(1)</script>"`, `accent = ""`, campo ausente) não grava nada e mostra "Não foi possível salvar: <motivo>." em `role="alert"`, sem interpretar o texto como HTML | unitário: `parsePreferencesForm`; e2e: altera o `value` do rádio pela página antes de salvar e confere a mensagem e o banco inalterado |
| CA12 | Painéis no salvar: ordem com id repetido, a mais ou faltando (ex.: `today, today, agenda, tasks`), todos ocultos ou painel inicial oculto não gravam nada e mostram o motivo de "Casos-limite" | unitário: `parsePreferencesForm`; e2e: ocultar o painel inicial e salvar; inserir um id extra no formulário pela página e salvar |
| CA13 | Na edição dos painéis, "Subir" e "Descer" trocam a posição na lista; "Subir" fica desabilitado no primeiro e "Descer" no último; cada controle tem alvo de pelo menos 44 x 44 px | unitário: `settings-form.test.tsx`; e2e: `boundingBox()` |
| CA14 | Duplo envio: dois cliques seguidos em "Salvar" resultam em um único envio processado por vez (botão desabilitado com "Salvando…" durante o envio), uma única linha no banco e o estado final igual ao escolhido | e2e: `dblclick` e contagem de linhas da tabela |
| CA15 | Sessão ausente: sem sessão, `/settings` redireciona para `/login`; com a sessão apagada depois de abrir `/settings`, tocar em "Salvar" não grava nada, e recarregar leva a `/login`. A Server Action chama `requireSession()` e usa só o `user.id` da sessão, ignorando qualquer `userId` no formulário | unitário: a action com `requireSession` rejeitando não chama o banco; e2e: `context.clearCookies()` antes de salvar |
| CA16 | `/` tem o link "Configurações" no canto superior direito, no lugar do "Sair"; `/settings` tem o "Sair" e o link "Voltar" para `/`; os dois links com alvo de pelo menos 44 px | unitário: `page.test.tsx`; e2e: o teste do carrossel passa a procurar "Configurações" |
| CA17 | O `docs/design.md` ganha a tabela das cores de ação (a de "Opções"), o alerta de preferência inválida e a tela de configurações nos componentes, e registra no histórico; nenhum componente usa cor solta | manual: leitura; `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado |
| CA18 | O `docs/prd.md` diz que o layout tem uma opção só por enquanto (F12 e item 6 do fatiamento) e ganha uma linha na tabela "Mudanças" | manual: leitura |
| CA19 | `make test`, `make lint` e `make e2e` verdes; os testes e2e existentes do carrossel continuam passando com as preferências limpas antes de cada teste | manual: os três comandos; o job `e2e` do CI verde no PR |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o app tem um usuário único, sem cadastro (ADR 0002), e a action não recebe id de usuário (o CA15 confere que ela usa só o da sessão).

## Fora de escopo
- Opção de layout: um layout só (resposta do usuário na triagem).
- Tema "automático" que segue o sistema (recomendação da triagem).
- As outras preferências do F12: local do clima (#13), relógios (#12), modo noturno (#14) e produtividade (M4). A tabela só deixa espaço para elas (ADR 0005).
- Mais de um layout de configurações, busca ou atalhos; arrastar para reordenar painéis.
- Aplicar o tema na tela de login a partir do último usuário.

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts`: tabela `userPreferences` (`user_preferences`) e as relações com `user`.
- `drizzle/0001_<nome>.sql` e `drizzle/meta/`: migração gerada por `make db-generate`.
- `src/lib/preferences/options.ts`: listas `THEMES` e `ACCENTS` (código e rótulo), `DEFAULT_THEME = "dark"`, `DEFAULT_ACCENT = "green"`, e os tipos `Theme` e `Accent`.
- `src/lib/preferences/parse.ts` (puro): `parsePreferences(row | undefined, defaultPanels)` → `{ theme, accent, panels, invalid: ("theme" | "accent" | "panels")[] }`; `parsePreferencesForm(formData, panelIds)` → `{ ok: true, value } | { ok: false, reason }`. Testes em `parse.test.ts`.
- `src/lib/preferences/store.ts`: `getUserPreferences(userId)` (um `select` pela chave) e `saveUserPreferences(userId, value)` (`insert … onConflictDoUpdate` com `target: userPreferences.userId`). Testes em `store.db.test.ts`.
- `src/lib/preferences/current.ts`: `getCurrentPreferences()` envolvido em `cache()` do React, que lê a sessão por `getSession(await headers())`; sem sessão devolve os padrões e `invalid: []`, sem consultar a tabela.
- `src/app/layout.tsx`: vira `async`, chama `getCurrentPreferences()`, põe `theme` como classe e `data-accent` no `<html>` e, com `invalid` não vazio, renderiza `<PreferencesAlert>`.
- `src/app/preferences-alert.tsx`: o alerta, `role="alert"`, texto 14 px em `--destructive` sobre `--card` com fio `--border`, fixo no topo e centrado, acima do carrossel (`z-30`), respeitando `env(safe-area-inset-*)`.
- `src/app/globals.css`: o tema escuro continua em `.dark`; o claro passa a ser `:root` e `.light`; blocos `[data-accent="<opção>"]` e `.dark[data-accent="<opção>"]` para as 4 cores novas (o verde segue nos tokens base).
- `src/app/page.tsx`: lê `getCurrentPreferences()` e passa `panels` a `resolvePanels`; troca o `SignOutButton` por um `<Link href="/settings">` "Configurações" no estilo fantasma.
- `src/app/panels.tsx`: exporta também `panelIds` (os ids do registro, na ordem).
- `src/app/settings/page.tsx` (Server Component): título "Configurações", link "Voltar", o formulário e o `SignOutButton`; coluna centrada de no máximo 480 px, com rolagem vertical permitida (não é painel).
- `src/app/settings/actions.ts` (`"use server"`): `savePreferences(prevState, formData)` chama `requireSession()`, `parsePreferencesForm`, `saveUserPreferences` e `revalidatePath("/", "layout")`; devolve `{ status: "saved" } | { status: "error", message }`.
- `src/app/settings/settings-form.tsx` (Client Component): `useActionState(savePreferences, …)`; grupos de rádios para tema e cor (com amostra da cor em `bg-accent` dentro de um `data-accent` local), lista de painéis com caixa "Visível", botões "Subir"/"Descer" e rádio "Inicial"; campos enviados: `theme`, `accent`, `order` (um por painel, na ordem), `hidden` (um por oculto), `initial`. Mensagem de sucesso em `role="status"` (`--muted-foreground`); erro no formato do `docs/design.md`. Testes em `settings-form.test.tsx`.
- `src/app/sign-out-button.tsx`: só o comentário muda (passa a viver em `/settings`).
- `src/test/db.ts`: `resetAuthTables` passa a limpar `user_preferences` também.
- `e2e/preferences.spec.ts` (novo) e `e2e/db.ts` (auxiliar que abre o `skopia_e2e` por `E2E_DATABASE_URL` para limpar e gravar preferências); `e2e/carousel.spec.ts` limpa as preferências no `beforeEach` e procura "Configurações" no lugar de "Sair".
- `docs/design.md`, `docs/prd.md` e `docs/adr/0005-tabela-de-preferencias.md`.

**Dados:**
```
user_preferences
  user_id     text primary key references "user"(id) on delete cascade
  theme       text null
  accent      text null
  panels      jsonb null      -- { order: string[], hidden: string[], initial: string }
  updated_at  timestamp not null default now()
```
Sem dado a migrar: a tabela nasce vazia e a ausência de linha equivale aos padrões.

**Interfaces:**
- Rota `GET /settings` (protegida pelo proxy, já que não está no matcher aberto).
- Server Action `savePreferences(prevState, formData)` descrita acima.
- `getCurrentPreferences(): Promise<{ theme: Theme; accent: Accent; panels: PanelConfig; invalid: InvalidField[] }>`.

**Decisões:**
- Tema `dark` e `light`, padrão `dark` (recomendação da triagem) — o `docs/design.md` diz que o claro "entra na escolha de tema (F12, #10)" e que o escuro é o padrão. Alternativa descartada: "automático", que nenhuma fonte pede.
- Layout sem preferência, coluna nem controle, com o PRD ajustado (recomendação da triagem) — a resposta foi "só uma opção por enquanto". Alternativa descartada: um controle com uma única opção, que não muda nada na tela.
- Cor de ação: verde (padrão), azul, âmbar, violeta e ciano, com os pares da tabela "Opções" (recomendação da triagem) — a resposta foi seguir a sugestão, e o vermelho fica de fora porque o `--destructive` é reservado a erro. Alternativa descartada: outra quantidade dentro de 3 a 5, ou outros matizes.
- Valor inválido no banco: padrão só no campo inválido, app utilizável e alerta que explica e aponta a correção (recomendação da triagem) — segue a resposta "mostrar um erro na tela, explicando o que acontece". Alternativa descartada: tela de erro que bloqueia o painel até a correção.
- Painéis guardados e editados nesta issue (recomendação da triagem) — a spec da #8 deixou isso para a #10 e nenhum outro item do fatiamento cobre. Alternativa descartada: um item novo do fatiamento.
- Tela de configurações em `/settings`, aberta pelo link no canto, com o "Sair" dentro dela (recomendação da triagem) — o comentário de `src/app/page.tsx` já previa a mudança. Alternativa descartada: manter o "Sair" na página e um segundo botão.
- Tabela `user_preferences` no Postgres, lida no servidor em `src/app/layout.tsx` (recomendação da triagem) — o ADR 0002 define a camada de dados e o PRD pede preferências só no servidor. Alternativa descartada: `localStorage` ou cookie, que o PRD descarta.
- Leitura e gravação só com sessão; `/login` usa os padrões (recomendação da triagem) — o `AGENTS.md` exige `requireSession()` em toda Server Action protegida. Alternativa descartada: expor as preferências sem sessão para o login.
- Uma coluna por preferência, `text` e não `enum` do Postgres (ADR 0005) — com `text`, um valor desconhecido pode existir e virar o alerta pedido, e opção nova não exige migração. Alternativa descartada: `pgEnum`, que recusaria o valor no banco e pediria migração a cada opção.
- Um formulário com "Salvar" que grava os três campos juntos — corrige todos os campos inválidos de uma vez e cabe nos dois toques por ação. Alternativa descartada: salvar a cada toque, que multiplica envios e complica o duplo envio.
- Cor aplicada por `data-accent` no `<html>` e seletores em `globals.css` — mantém os tokens num só lugar, sem estilo inline. Alternativa descartada: variáveis CSS inline no `<html>` vindas do servidor, que espalham hex fora do `globals.css`.
- `revalidatePath("/", "layout")` depois de salvar — a doc do Next 16 diz que, chamada numa Server Function, atualiza a tela na hora, e o tipo `layout` alcança o `<html>` do layout raiz. Alternativa descartada: `router.refresh()` no cliente, um passo a mais sem ganho.

**Fontes da documentação:**
- Next.js 16.4.6 — Context7 `/vercel/next.js/v16.4.5` (`revalidatePath`, `useActionState` em formulários). Versão não confirmada (16.4.5 é a mais próxima disponível; sem `node_modules` instalado para a doc local).
- Drizzle ORM 0.45.4 — Context7 `/drizzle-team/drizzle-orm/0.45.4` (`onConflictDoUpdate` com `target`, `jsonb`).
- React 19.3.1 — `cache()` e `useActionState`: não verificada.

**ADR:** [docs/adr/0005-tabela-de-preferencias.md](../docs/adr/0005-tabela-de-preferencias.md) (o 0004 está no PR #22).

## Testes
- **Unitários (`make test`, projeto `unit`):** `parse.test.ts` (linha ausente, nulos, valores válidos, inválidos por campo, `panels` sem forma, ids desconhecidos, formulário válido e cada motivo de recusa); `settings-form.test.tsx` (estado inicial, Subir/Descer e desabilitados, "Salvando…", mensagens); `page.test.tsx` (link "Configurações", painéis vindos das preferências com `getCurrentPreferences` simulado); `actions.test.ts` (sem sessão não toca o banco; ignora `userId` do formulário); `globals.css` com os 10 pares de cor.
- **Banco (`make test`, projeto `db`):** `store.db.test.ts` (cria, atualiza sem duplicar, lê linha ausente como `undefined`, `on delete cascade` ao apagar o usuário).
- **Ponta a ponta (`make e2e`):** `e2e/preferences.spec.ts` cobre CA2 a CA8, CA10 a CA16; o `beforeEach` limpa `user_preferences` no `skopia_e2e`. `e2e/carousel.spec.ts` continua verde.

## Passos de produção
- Aplicar a migração `drizzle/0001_*` no banco de produção pelo runbook (`tools/migrate.mjs` da imagem, ADR 0002), antes ou junto do deploy desta versão.

## Riscos e dúvidas
- O PR #22 (#9) também mexe em `src/app/page.tsx` e usa o ADR 0004; fazer o merge dele antes de implementar evita conflito. Se ele mudar de número de ADR, este passa a ser o seguinte livre.
- O layout raiz passa a ler a sessão, o que torna todas as páginas dinâmicas e soma uma consulta por requisição além da do proxy; para um usuário único isso é aceitável.
- A Server Action chamada sem sessão passa antes pelo proxy, que responde com redirecionamento; o CA15 confere o efeito observável (nada gravado, recarga vai a `/login`) e não o formato da resposta.

## Histórico
- 2026-11-25: criação.
- 2026-11-25: aprovada.
