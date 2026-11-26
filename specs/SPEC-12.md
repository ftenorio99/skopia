# SPEC-12: Painel Hoje: relógio principal e relógios de outros fusos

**Issue:** #12 · **PRD:** F1 (item 8 do M2), F12 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-11-26

## Contexto
O F1 do PRD define o Painel Hoje com "relógio principal e relógios de outros fusos, clima resumido, próximo compromisso e tarefas do dia". Hoje, em `src/app/panels.tsx`, o painel `"today"` ainda é um `SamplePanel` provisório com o texto "Em construção.". Além disso, o F12 prevê a configuração dos relógios guardada só no servidor, seguindo o padrão da tabela `user_preferences` definida no [ADR 0005](../docs/adr/0005-tabela-de-preferencias.md).

## Objetivo
O Painel Hoje exibe o relógio principal (hora e data no fuso local do navegador) e os relógios de outros fusos configurados pelo usuário em `/settings`, com as preferências salvas na coluna `clocks` de `user_preferences` e validadas pelo servidor.

## Comportamento esperado
| Quem | Faz | Acontece |
|---|---|---|
| Usuário sem relógios salvos (`clocks` nulo ou vazio) | Abre `/` no painel Hoje | Vê o relógio principal em formato 24h (`HH:mm`), a data atual em português no fuso local do navegador e nenhuma lista de fusos secundários |
| Usuário com relógios salvos | Abre `/` no painel Hoje | Vê o relógio principal, a data e os relógios secundários configurados (rótulo ou nome da cidade e hora `HH:mm` no respectivo fuso), tudo sem rolagem interna em 667 × 375 px |
| Usuário | Mantém `/` aberto na virada do minuto | O relógio principal e os relógios secundários atualizam para o novo minuto sem recarregar a página e sem animação |
| Usuário | Abre `/settings` | Vê a seção "Relógios" com os fusos configurados (cada um com fuso IANA e rótulo opcional) e pode adicionar até 4 fusos ou remover existentes |
| Usuário | Adiciona ou remove fusos em `/settings` e toca em "Salvar" | Os relógios são validados e gravados em `user_preferences.clocks`; ao voltar para `/`, o painel Hoje exibe os novos relógios |
| Banco com `clocks` inválido | Usuário abre `/` ou `/settings` | `clocks` cai no padrão vazio (`[]`), o app continua utilizável e `PreferencesAlert` exibe a linha da preferência `"Relógios"` com o link para `/settings` |
| Envio adulterado ou fora dos limites em `/settings` | Toca em "Salvar" | Nada é gravado e aparece `"Não foi possível salvar: <motivo>."` abaixo do botão |

### Regras e casos de borda
- **Relógio principal:** hora em 24h (`HH:mm`), usando `Atkinson Hyperlegible Mono` com `tabular-nums`, e data em português (`pt-BR`, ex.: `quinta-feira, 15 de janeiro`) no fuso local do navegador. Não exibe segundos contínuos nem formato 12h.
- **Relógios secundários:** cada item tem `{ timeZone: string, label: string | null }`.
  - **Padrão:** `[]` (nenhum relógio secundário) quando `clocks` for `null` na linha de `user_preferences` ou quando não houver linha para o usuário, **sem** gerar alerta.
  - **Rótulo:** opcional; quando vazio ou só com espaços, é normalizado para `null` na gravação e exibido pelo nome curto derivado do fuso IANA (último segmento após `/`, trocando `_` por espaço, ex.: `America/New_York` → `New York`). Máximo de **30 caracteres** (inclusivo: 30 é aceito, 31 é recusado no salvar). Texto com tags (ex.: `<b>NY</b>`) é renderizado como texto puro pelo React, nunca como HTML.
  - **Fuso horário:** identificador IANA válido aceito por `Intl.DateTimeFormat("pt-BR", { timeZone })`, não vazio e com no máximo **64 caracteres**. Valores fora disso são recusados ao salvar e considerados inválidos ao ler do banco.
  - **Quantidade máxima:** até **4 relógios secundários** (inclusivo: 0 a 4 são aceitos; 5 ou mais são recusados ao salvar e considerados inválidos ao ler do banco). Na interface de `/settings`, ao atingir 4 relógios, o botão "Adicionar relógio" fica desabilitado.
- **Espaço reservado no Painel Hoje:** o layout do painel Hoje nesta issue exibe apenas o relógio principal (hora e data) e os relógios secundários, deixando área organizada para receber próximo compromisso/tarefas (#13) e clima resumido (M3) sem precisar redesenhar a estrutura nem gerar rolagem vertical em `667 × 375 px`.
- **Mensagem de erro de leitura (`PreferencesAlert`):** segue o formato da SPEC-10: `A preferência "Relógios" tem um valor que o skopia não reconhece. Está valendo o padrão (nenhum relógio adicional). Para corrigir, salve suas preferências em Configurações.`
- **Mensagens de erro ao salvar (`parsePreferencesForm`):**
  - fuso vazio ou não reconhecido por `Intl.DateTimeFormat`: `"o fuso horário informado é inválido"`
  - mais de 4 relógios: `"escolha no máximo 4 relógios adicionais"`
  - rótulo com mais de 30 caracteres: `"o rótulo do relógio deve ter no máximo 30 caracteres"`

## Telas
### painel-hoje
**Rota:** `/` (painel `"today"` no carrossel)

**O que aparece:**
- Relógio principal em destaque: hora em `HH:mm` (`Atkinson Hyperlegible Mono`, `tabular-nums`, `64 px` / `4rem`, peso `600`) e data por extenso em português abaixo (`--muted-foreground`).
- Quando há relógios secundários configurados: grade/faixa compacta de cartões (`--card`, fio `--border`) com até 4 fusos, mostrando em cada cartão o rótulo (ou cidade derivada do fuso) em maiúsculas `12 px` (`--muted-foreground`) e a hora `HH:mm` em `Atkinson Hyperlegible Mono` `tabular-nums`.
- Quando não há relógios secundários: apenas o relógio principal e a data, sem cartões vazios ou mensagens de "nenhum fuso".
- Área livre preparada para os blocos futuros da #13 e de clima (M3), cabendo em `667 × 375 px` sem rolagem interna.

**Ações:**
- Nenhuma ação interativa própria dentro do painel nesta issue (a navegação do carrossel e o link "Configurações" no canto superior direito são os existentes em `/`).

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Usuário logado com 2 relógios salvos (`America/New_York` com rótulo `"Nova York"` e `Europe/London` sem rótulo) e relógio fixo em `2026-01-15T10:30:00-03:00` | sim |
| vazio | Usuário logado sem relógios salvos (`clocks` nulo ou `[]`) e relógio fixo em `2026-01-15T10:30:00-03:00` | sim |
| erro | `user_preferences.clocks` inválido no banco — exibe o alerta de preferência inválida compartilhado no layout raiz (SPEC-10) | não — o alerta de preferência inválida já é comum ao layout inteiro (SPEC-10) |

**Referência:** nenhuma

### configuracoes
**Rota:** `/settings`

**O que aparece:**
- Os blocos existentes de `/settings` (Tema, Cor de ação, Painéis) seguidos do novo bloco `Relógios (outros fusos)`.
- Lista dos relógios configurados, cada item em cartão (`--card`, fio `--border`) com:
  - campo de seleção/texto para o fuso IANA (rótulo `"Fuso horário"` visível acima do campo, altura mínima `44 px`, com lista de fusos comuns via `<datalist>` ou `<select>` + opção de digitar fuso IANA)
  - campo de texto para o rótulo opcional (rótulo `"Rótulo (opcional)"` visível acima do campo, altura mínima `44 px`, `maxLength={30}`)
  - botão `"Remover"` com alvo mínimo de `44 × 44 px`.
- Botão `"Adicionar relógio"` com alvo mínimo de `44 px` (desabilitado quando houver 4 relógios).
- Botão primário `"Salvar"` e botão fantasma `"Sair"` abaixo da divisória.

**Ações:**
- Tocar em `"Adicionar relógio"` → acrescenta um novo item de relógio na lista (até o limite de 4).
- Tocar em `"Remover"` de um item → remove o item da lista no formulário.
- Tocar em `"Salvar"` → envia tema, cor, painéis e relógios juntos pela Server Action `savePreferences`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Usuário logado abre `/settings` com 2 relógios salvos (`America/New_York` / `"Nova York"` e `Europe/London` / `null`) | sim |
| vazio | Usuário logado abre `/settings` sem relógios salvos (`clocks` nulo ou `[]`) | sim |
| erro | Envio com fuso inválido exibe a mensagem de erro abaixo de `"Salvar"` | não — o formato da mensagem de erro de `/settings` já segue o padrão da SPEC-10 |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | A migração do Drizzle adiciona a coluna nulável `clocks` (`jsonb`) em `user_preferences`, aplicada por `make db-migrate` em dev | db: `src/lib/preferences/store.db.test.ts` grava e lê `clocks`; manual: `make db-migrate` em dev |
| CA2 | Com `clocks` ausente ou `null`, `parsePreferences` devolve `clocks: []` e `invalid` sem `"clocks"`; `/` abre o painel Hoje com relógio principal `HH:mm` (`tabular-nums`), data em português e sem cartões de fusos secundários | unitário: `parse.test.ts` e `today-panel.test.tsx`; e2e: `e2e/today-clocks.spec.ts` |
| CA3 | `parsePreferences` aceita array válido de até 4 relógios (`{ timeZone, label }`) e rejeita para `invalid: ["clocks"]` (voltando a `[]`) quando não é array, tem mais de 4 itens, item sem `timeZone` IANA válido ou `label` não-string/maior que 30 chars | unitário: `parse.test.ts` |
| CA4 | Quando `clocks` está inválido no banco, `/` e `/settings` continuam utilizáveis, exibem apenas o relógio principal no painel Hoje e mostram no `PreferencesAlert` a linha da preferência `"Relógios"` com link para `/settings` | unitário: `preferences-alert.test.tsx`; e2e: `e2e/today-clocks.spec.ts` grava valor inválido no banco e confere o alerta |
| CA5 | Em `/`, com relógios salvos (ex.: `America/New_York` `"Nova York"` e `Europe/London` sem rótulo), o painel Hoje exibe os dois relógios secundários com a hora certa no fuso respectivo e rótulo `"Nova York"` e `"London"`, cabendo em `667 × 375 px` sem rolagem interna (`scrollHeight <= clientHeight`) | unitário: `today-panel.test.tsx`; e2e: `e2e/today-clocks.spec.ts` com `page.clock.setFixedTime` |
| CA6 | Na virada do minuto em `/`, o relógio principal e os relógios secundários atualizam o horário exibido sem recarregar a página | unitário: `today-panel.test.tsx` com `vi.useFakeTimers` |
| CA7 | Em `/settings`, é possível adicionar até 4 relógios (o botão `"Adicionar relógio"` desabilita no 4º item), remover um item e salvar tudo junto; a gravação persiste em `user_preferences.clocks` e `/` passa a refletir a nova lista | unitário: `settings-form.test.tsx`; e2e: `e2e/today-clocks.spec.ts` |
| CA8 | Todos os controles da seção de relógios em `/settings` ("Adicionar relógio", "Remover", campos de fuso e rótulo) têm alvo mínimo de `44 px` | e2e: `boundingBox()` em `e2e/today-clocks.spec.ts` |
| CA9 | Entrada vazia ou inválida (inclusive texto malicioso): enviar fuso vazio, fuso inválido (ex.: `"Mars/Olympus"`) ou rótulo com `<script>alert(1)</script>` (<= 30 chars salvo como texto puro; > 30 chars recusado) em `/settings` não grava dado inválido no banco e exibe `"Não foi possível salvar: <motivo>."` em `role="alert"` quando inválido | unitário: `parse.test.ts`; e2e: `e2e/today-clocks.spec.ts` |
| CA10 | Abuso de limite: tentar enviar 5 relógios ou rótulo com 31 caracteres em `/settings` não grava nada no banco e exibe `"Não foi possível salvar: <motivo>."` em `role="alert"` | unitário: `parse.test.ts`; e2e: `e2e/today-clocks.spec.ts` |
| CA11 | Sessão ausente: sem sessão `/settings` redireciona para `/login`; limpando cookies antes de salvar relógios em `/settings`, nada é gravado no banco e recarregar leva a `/login` | e2e: `e2e/today-clocks.spec.ts` |
| CA12 | Duplo envio: dois cliques seguidos em `"Salvar"` após alterar relógios resultam em um único envio por vez (`"Salvando…"` desabilitado) e estado final único e consistente no banco | e2e: `e2e/today-clocks.spec.ts` |
| CA13 | `docs/design.md` registra o tamanho do relógio principal do painel Hoje (sem reformatar o restante do arquivo) e nenhum componente `.tsx` usa cor hex solta | manual: leitura e `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado |
| CA14 | `make test`, `make lint`, `make e2e` e `make screenshots` verdes, gerando os 4 pares de PNG esperados (`painel-hoje--padrao`, `painel-hoje--vazio`, `configuracoes--padrao`, `configuracoes--vazio` em `--celular` e `--computador`) | manual: saída dos comandos e conferência dos arquivos em `screenshots/` |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o skopia tem usuário único sem cadastro (ADR 0002), não há rota parametrizada por usuário e `savePreferences` usa exclusivamente o `user.id` da sessão.

## Fora de escopo
- Próximo compromisso e tarefas do dia no Painel Hoje (ficam para a #13).
- Clima resumido no Painel Hoje e configuração de local do clima (ficam para M3).
- Formato 12h, exibição contínua de segundos ou configuração separada de fuso para o relógio principal (recomendação da triagem).
- Edição dos relógios diretamente no Painel Hoje (recomendação da triagem).

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts`: adicionar coluna `clocks: jsonb("clocks")` (nulável) em `userPreferences`.
- `drizzle/0002_<nome>.sql` e `drizzle/meta/`: migração gerada por `make db-generate`.
- `src/lib/preferences/clocks.ts` (novo, puro): tipos `ClockConfig` (`{ timeZone: string; label: string | null }`), constantes `MAX_CLOCKS = 4`, `MAX_CLOCK_LABEL_LENGTH = 30`, `MAX_TIMEZONE_LENGTH = 64`, `COMMON_TIMEZONES` (lista curada de fusos IANA comuns para auxílio no formulário), `isValidTimeZone(tz)`, `formatTimeZoneShortName(tz)` e `formatClockTime(date, timeZone)` / `formatTodayDate(date)`.
- `src/lib/preferences/parse.ts` e `parse.test.ts`: incluir `"clocks"` em `InvalidField`, `clocks: unknown` em `PreferencesRow`, `clocks: ClockConfig[]` em `Preferences` e `PreferencesValue`; validar leitura em `parsePreferences` e campos `clockTimeZone` / `clockLabel` (arrays paralelos no `FormData`) em `parsePreferencesForm`.
- `src/lib/preferences/store.ts` e `store.db.test.ts`: incluir `clocks` no `select` de `getUserPreferences` e no `insert`/`update` de `saveUserPreferences`.
- `src/app/preferences-alert.tsx` e `preferences-alert.test.tsx`: incluir entrada `clocks: { name: "Relógios", fallback: "nenhum relógio adicional" }` em `FIELDS`.
- `src/components/today/today-panel.tsx` (novo, `"use client"`) e `today-panel.test.tsx`: recebe `clocks: ClockConfig[]`; usa `useEffect` + timer alinhado ao próximo minuto para atualizar o `Date` atual no cliente (evitando mismatch de hidratação no SSR com um estado inicial `null` antes da montagem); renderiza relógio principal (`HH:mm`, `font-mono tabular-nums`, `text-[4rem]` / `64px`, `leading-none font-semibold`), data local em `pt-BR` e a grade opcional dos relógios secundários, garantindo `overflow-hidden` / layout sem rolagem em `667 × 375 px`.
- `src/app/panels.tsx` e `src/app/page.tsx`: `panelRegistry` pode continuar ou receber `TodayPanel` com `clocks` vindo de `getCurrentPreferences()` em `src/app/page.tsx` (passando `clocks={preferences.clocks}` para o painel `"today"` ao montar os painéis em `page.tsx`, ou tornando `buildPanelRegistry(preferences)` em `panels.tsx`).
- `src/app/settings/page.tsx` e `src/app/settings/settings-form.tsx` (+ `settings-form.test.tsx`): passar `clocks={preferences.clocks}` para `SettingsForm`; adicionar fieldset `"Relógios (outros fusos)"` com lista dinâmica (até 4 itens), inputs `name="clockTimeZone"` (com `<datalist>` de `COMMON_TIMEZONES` para facilitar escolha no celular/desktop e ainda aceitar qualquer IANA válido) e `name="clockLabel"`, botão `"Remover"` e botão `"Adicionar relógio"`.
- `docs/design.md`: acrescentar na linha da escala tipográfica o tamanho do relógio principal do painel Hoje (`64 px`, peso `600`, `tabular-nums`) e uma nota na seção "Tela de configurações" sobre o bloco de relógios, sem reformatar o restante do arquivo.
- `Makefile`, `.gitignore`, `playwright.config.ts`, `playwright.telas.config.ts` (novo) e `e2e/telas/painel-hoje.spec.ts` / `e2e/telas/configuracoes.spec.ts` (novos): configurar o alvo `make screenshots` conforme `docs/guias/telas-e-screenshots.md`, com `testIgnore: "**/telas/**"` em `playwright.config.ts` e `screenshots/` no `.gitignore`.
- `e2e/db.ts` e `e2e/today-clocks.spec.ts` (novo): atualizar helper `setPreferences` para aceitar `clocks` opcional e cobrir CA2, CA4, CA5, CA7–CA12.

**Dados:**
```
user_preferences (adição de coluna)
  ...
  clocks      jsonb null      -- Array<{ timeZone: string; label: string | null }>
```
Sem dado a migrar: linhas existentes ficam com `clocks = null`, interpretado como `[]` sem erro.

**Interfaces:**
- `type ClockConfig = { timeZone: string; label: string | null }`
- `TodayPanel({ clocks }: { clocks: ClockConfig[] })`
- `SettingsForm` ganha prop `clocks: ClockConfig[]`

**Decisões:**
- Persistir relógios em coluna nulável `clocks` (`jsonb`) na tabela `user_preferences` (recomendação da triagem) — o ADR 0005 define uma coluna nulável por preferência nova com padrão sem erro quando nula. Alternativa descartada: tabela separada ou `localStorage`.
- Relógio principal em formato 24h (`HH:mm`, `tabular-nums`, `Atkinson Hyperlegible Mono`) e data no fuso local do navegador (recomendação da triagem) — atende à leitura de relance do `docs/design.md` sem animações nem troca contínua de segundos. Alternativa descartada: formato 12h, segundos contínuos ou fuso principal configurável à parte.
- Iniciar sem relógios secundários (`[]`) quando `clocks` for nulo e configurá-los em `/settings` com fuso IANA validado via `Intl.DateTimeFormat` e rótulo opcional (recomendação da triagem) — segue o ADR 0005 e centraliza as preferências em `/settings` (F12). Alternativa descartada: pré-popular fusos fixos ou editar no painel Hoje.
- Incluir apenas relógio principal e relógios secundários no Painel Hoje, mantendo estrutura pronta para #13 e clima M3 (recomendação da triagem) — respeita a separação entre os itens 8 e 9 do fatiamento do PRD. Alternativa descartada: antecipar dados do kairo ou clima nesta issue.
- Limitar a 4 relógios secundários e 30 caracteres no rótulo — garante que o painel Hoje caiba na tela alvo de `667 × 375 px` sem rolagem interna e protege contra abuso de limite. Alternativa descartada: lista ilimitada com rolagem interna, que viola o `docs/design.md`.
- Usar campo de texto com `<datalist>` de fusos comuns para `clockTimeZone` — permite escolha rápida por toque nos fusos principais e ainda aceita qualquer fuso IANA válido sem acoplar a uma lista fechada. Alternativa descartada: `<select>` com centenas de fusos IANA difícil de rolar no celular.

**Fontes da documentação:**
- Next.js 16.4.6 — já consultado na SPEC-10 (`Context7 /vercel/next.js/v16.4.5` para `revalidatePath` e `useActionState`, versão não confirmada).
- Drizzle ORM 0.45.4 — já consultado na SPEC-10 (`Context7 /drizzle-team/drizzle-orm/0.45.4` para `jsonb` e `onConflictDoUpdate`).
- React 19.3.1 — não verificada (`useEffect`, `useState`).
- Playwright 1.65.1 — guia da fábrica `telas-e-screenshots.md` (`page.clock.setFixedTime`, `playwright.telas.config.ts`).
- `Intl.DateTimeFormat` — API padrão ECMAScript (Node 26 / Chromium).

**ADR:** nenhum (usa o padrão já estabelecido no [ADR 0005](../docs/adr/0005-tabela-de-preferencias.md)).

## Testes
- **Unitários (`make test`, projeto `unit`):**
  - `src/lib/preferences/parse.test.ts`: `clocks` nulo/ausente → `[]`; array válido até 4 itens; formatos inválidos (>4 itens, fuso inválido, rótulo > 30 chars, não-array); `parsePreferencesForm` válido e recusas (fuso inválido, > 4 relógios, rótulo > 30 chars).
  - `src/components/today/today-panel.test.tsx`: renderização sem fusos secundários, com fusos secundários (rótulo customizado e nome derivado), e atualização na virada do minuto com `vi.useFakeTimers`.
  - `src/app/settings/settings-form.test.tsx`: adicionar até 4 relógios (desabilita no 4º), remover relógio, envio de `clockTimeZone` e `clockLabel`.
  - `src/app/preferences-alert.test.tsx`: mensagem para campo inválido `"clocks"`.
- **Banco (`make test`, projeto `db`):**
  - `src/lib/preferences/store.db.test.ts`: grava e lê `clocks` em `user_preferences`.
- **Ponta a ponta (`make e2e`):**
  - `e2e/today-clocks.spec.ts`: cobre CA2, CA4, CA5, CA7, CA8, CA9, CA10, CA11 e CA12.
- **Screenshots (`make screenshots`):**
  - `e2e/telas/painel-hoje.spec.ts` e `e2e/telas/configuracoes.spec.ts` gerando os 4 pares em `screenshots/`.

## Passos de produção
- Aplicar a migração `drizzle/0002_*` no banco de produção pelo runbook (`tools/migrate.mjs` da imagem, ADR 0002), antes ou junto do deploy desta versão.

## Riscos e dúvidas
- Nenhum relevante; caso o alvo `make screenshots` encontre falha de ambiente do Chromium na VM, o job `e2e` do CI já pode executar `make screenshots` se configurado no `ci.yml` (ou o usuário roda localmente conforme o guia).

## Histórico
- 2026-11-26: criação.
- 2026-11-26: aprovada para implementação.
