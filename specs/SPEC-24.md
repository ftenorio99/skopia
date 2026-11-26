# SPEC-24: Clima detalhado com Open-Meteo e local nas configurações

**Issue:** #24 · **PRD:** F5 (item 13 do M3), F1 (clima resumido), F11, F12 (local do clima) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** aprovada · **Atualizada em:** 2026-11-26

## Contexto
O F5 do PRD pede a "previsão detalhada pelo Open-Meteo, no local configurado", o F12 põe o "local do clima" entre as preferências guardadas só no servidor e o F1 inclui o "clima resumido" no painel Hoje, que a SPEC-12 deixou para o M3. O skopia ainda não tem painel de clima, nem a preferência de local, nem uma integração com o Open-Meteo. O Focus Dock já faz isso em `lib/operations/weather.ts` e `components/weather-forecast.tsx`, que o `docs/levantamento/reaproveitamento.md` manda portar com o "local por configuração". A política `weather` (15 min, velho após 30 min) já existe em `src/lib/runtime/refresh-policies.ts`.

## Objetivo
O carrossel ganha o painel Clima, com a previsão do Open-Meteo para o local salvo em `/settings`, e o painel Hoje passa a mostrar o clima resumido do mesmo local. Os dois leem a mesma fonte do runtime, com cache de leitura, e mostram os estados do F11.

## Comportamento esperado
| Quem | Faz | Acontece |
|---|---|---|
| Usuário sem local salvo (`weather_location` nulo ou sem linha) | Abre o painel Clima | Vê "Local do clima não configurado." e o link "Configurar" para `/settings`. Nenhuma chamada a `/api/weather` nem ao Open-Meteo |
| Usuário sem local salvo | Abre o painel Hoje | Vê, abaixo da data, a linha "Local do clima não configurado." com o link "Configurar". Nada é buscado |
| Usuário com local salvo | Abre o painel Clima | Vê o nome do local, o ícone da condição atual, a temperatura atual, a mínima e a máxima de hoje, 5 dias (rótulo do dia, ícone, máxima e mínima) e o rodapé com o `SourceStatus` e a hora da última atualização |
| Usuário com local salvo | Abre o painel Hoje | Vê, abaixo da data, uma linha com ícone, temperatura atual, mínima e máxima de hoje e o nome do local, junto dos relógios e dos blocos da #13, sem rolagem interna em 667 × 375 px |
| Usuário | Deixa o painel Clima ou o Hoje visível | A fonte busca de novo a cada 15 min. Sem nenhum dos dois visível, não há busca |
| Usuário | Abre o app com dado no cache de leitura | Vê o último dado na hora, com o estado do runtime (`Desatualizado` se tiver 30 min ou mais), enquanto a busca nova acontece |
| Open-Meteo fora do ar, lento (mais de 10 s), com `429` ou com resposta fora do esperado | O app busca o clima | Com dado anterior: o último dado continua na tela, o `SourceStatus` mostra "Erro ao atualizar" e a mensagem da falha aparece no rodapé, com "Tentar de novo". Sem dado: o painel Clima mostra só a mensagem e "Tentar de novo"; o Hoje mostra "Clima indisponível." Nunca aparece previsão inventada, e os outros painéis seguem normais |
| Usuário | Preenche nome, latitude, longitude e fuso do local em `/settings` e toca em "Salvar" | O local é validado e gravado em `user_preferences.weather_location`, junto com as outras preferências; ao voltar para `/`, os painéis mostram o clima do local novo, sem exibir o clima do local anterior |
| Usuário | Apaga os quatro campos do local e salva | `weather_location` vira nulo e os painéis voltam a "Local do clima não configurado." |
| Banco com `weather_location` inválido | Abre `/` ou `/settings` | O local cai no padrão (nenhum), o app segue utilizável e o `PreferencesAlert` mostra a linha "Local do clima" com o link para `/settings` |
| Envio adulterado, incompleto ou fora dos limites em `/settings` | Toca em "Salvar" | Nada é gravado e aparece "Não foi possível salvar: <motivo>." abaixo do botão |

### Regras e casos de borda
- **Local (`WeatherLocation`):** `{ name: string; latitude: number; longitude: number; timeZone: string }`. Os quatro campos são obrigatórios juntos.
  - **Nome:** texto sem espaços nas pontas, de 1 a **40** caracteres (inclusivo: 40 é aceito, 41 é recusado). Tags como `<b>x</b>` são texto puro, renderizadas pelo React sem virar HTML.
  - **Latitude:** número finito de **-90 a 90**, os dois limites aceitos (`90` passa, `90.0001` é recusado). **Longitude:** de **-180 a 180**, mesma regra. O formulário aceita ponto ou vírgula como separador decimal (`-15,79` vira `-15.79`); o valor é gravado como número, sem arredondar. Campo com outro texto (`abc`, `1e400`, `NaN`, `Infinity`) é recusado.
  - **Fuso:** identificador IANA aceito pelo `isValidTimeZone` de `src/lib/preferences/clocks.ts` (o mesmo dos relógios), até 64 caracteres. É mandado ao Open-Meteo como `timezone` e define onde "hoje" começa na previsão.
  - **Vazio:** os quatro campos vazios (ou só com espaços) gravam `weather_location = null`, sem erro. Um a três preenchidos recusam o envio.
  - **Leitura do banco:** objeto fora dessas regras (campo faltando, tipo errado, fora dos limites, nome vazio) é inválido: vale "nenhum local" e `invalid` ganha `"weatherLocation"`.
- **Mensagens ao salvar (`parsePreferencesForm`):**
  - um a três campos preenchidos: `"preencha nome, latitude, longitude e fuso do local do clima, ou deixe os quatro vazios"`
  - nome com mais de 40 caracteres: `"o nome do local do clima deve ter no máximo 40 caracteres"`
  - latitude inválida ou fora da faixa: `"a latitude deve ser um número entre -90 e 90"`
  - longitude inválida ou fora da faixa: `"a longitude deve ser um número entre -180 e 180"`
  - fuso inválido: `"o fuso horário do local do clima é inválido"`
- **Alerta de leitura (`PreferencesAlert`):** `A preferência "Local do clima" tem um valor que o skopia não reconhece. Está valendo o padrão (nenhum local configurado). Para corrigir, salve suas preferências em Configurações.`
- **Busca no Open-Meteo:** `GET <OPEN_METEO_URL>/v1/forecast` com `latitude`, `longitude`, `timezone`, `forecast_days=5`, `current=temperature_2m,weather_code` e `daily=weather_code,temperature_2m_max,temperature_2m_min`, em graus Celsius (o padrão da API), com tempo limite de **10 s** e sem repetir sozinha (quem repete é o runtime, ADR 0006).
- **Resposta válida:** `current.temperature_2m` e `current.weather_code` números finitos; `daily.time`, `daily.weather_code`, `daily.temperature_2m_max` e `daily.temperature_2m_min` arrays do mesmo tamanho, com **1 a 5** dias e datas `AAAA-MM-DD`; a mínima e a máxima do primeiro dia números finitos. Array com mais de 5 dias usa os 5 primeiros; com menos, o painel mostra os que vieram. Do segundo dia em diante, um valor `null` aparece como `--°`, e um `weather_code` `null` vira a condição `unknown`. Qualquer outra forma é `weather_invalid_response`.
- **Temperaturas:** arredondadas para o inteiro mais próximo no servidor (`Math.round`, com `-0` mostrado como `0`), seguidas de `°`. Negativas mostram o sinal (`-3°`). A mínima vem com `↓` em `--muted-foreground` e a máxima com `↑` em `--foreground`.
- **Condição (código WMO → `WeatherCondition`):** `0` e `1` → `clear` ("Céu limpo"); `2` → `partly-cloudy` ("Parcialmente nublado"); `3` → `clouds` ("Nublado"); `45` e `48` → `fog` ("Neblina"); `51` a `67` e `80` a `82` → `rain` ("Chuva"); `71` a `77`, `85` e `86` → `snow` ("Neve"); `95` a `99` → `thunderstorm` ("Tempestade"); qualquer outro código → `unknown` ("Condição não informada"), com ícone próprio. O código desconhecido nunca vira "Céu limpo". O nome em português é o `aria-label` do ícone.
- **Dias:** o primeiro dia da resposta tem o rótulo "Hoje"; os demais, o dia da semana abreviado em maiúsculas (`SEG.`, `TER.`…) e o dia do mês com dois dígitos, calculados da data `AAAA-MM-DD` sem fuso do navegador (como o `dateToWeekdayLabel` do Focus Dock).
- **Hora da última atualização:** o rodapé do painel Clima mostra o `SourceStatus` e, quando há dado, `· HH:mm` do `fetchedAt` no fuso do navegador, em `tabular-nums`.
- **Troca de local e cache:** a chave da fonte é `weather-<8 dígitos hex>`, um hash FNV-1a de 32 bits de `<latitude>|<longitude>|<timeZone>`. Local novo usa chave nova, então o cache do local anterior nunca aparece para ele. O nome mostrado vem das preferências da página, não do cache, e muda já ao salvar. Se `/api/weather` devolver um local com latitude, longitude ou fuso diferentes do esperado pela página (o usuário salvou outro local em outra aba), a busca falha com o código `location_changed`, nada vai para o cache e o painel mostra "O local do clima mudou. Recarregue a página."
- **Mensagens de falha no navegador (painel Clima e rodapé):** `weather_unavailable` → "O Open-Meteo não respondeu."; `weather_rate_limited` → "Limite do Open-Meteo atingido." (sem "Tentar de novo"); `weather_invalid_response` → "Resposta inesperada do Open-Meteo."; `weather_not_configured` → "Local do clima não configurado." com "Configurar"; sessão encerrada (`401`) → "Sessão encerrada." com "Entrar" (`/login`); outro código → "Não foi possível atualizar o clima.". No Hoje, sem dado, toda falha vira "Clima indisponível." em `--destructive`, sem botão (o detalhe fica no painel Clima).

## Telas
### clima
**Rota:** `/` (painel `"weather"`, título "Clima", no carrossel)

**O que aparece:**
- Em paisagem, duas áreas lado a lado separadas por um fio vertical em `--border`, como no Focus Dock; em retrato, uma sobre a outra, com fio horizontal.
- Área "agora": nome do local em maiúsculas 12 px com 0,08em (`--muted-foreground`); ícone da condição (40 px, `currentColor` em `--foreground`) e temperatura atual em `Atkinson Hyperlegible Mono` `tabular-nums` 64 px peso 600; abaixo, `↓ <mín>°` e `↑ <máx>°` de hoje em 16 px `tabular-nums`.
- Área "5 dias": cinco colunas iguais, cada uma com o rótulo do dia (12 px, maiúsculas, `--muted-foreground`), o dia do mês (12 px, `tabular-nums`), o ícone (24 px), a máxima (14 px, `--foreground`) e a mínima (14 px, `--muted-foreground`).
- Rodapé de uma linha: `SourceStatus` e `· HH:mm` da última atualização; em falha, a mensagem em `--destructive` e a ação (`Tentar de novo`, `Entrar` ou `Configurar`) como botão ou link fantasma com alvo de 44 px.
- Sem local: só a mensagem "Local do clima não configurado." (14 px, `--muted-foreground`) e o link fantasma "Configurar", centrados.
- Tudo cabe em 667 × 375 px sem rolagem interna, respeitando o padding das bordas seguras e os botões do carrossel, como o `AgendaPanel`.

**Ações:**
- `Tentar de novo` → refaz a busca da fonte (`refresh`).
- `Configurar` → vai para `/settings`.
- `Entrar` → vai para `/login`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Local `Brasília` (`-15.79`, `-47.88`, `America/Sao_Paulo`); Open-Meteo falso com 28° e código 2 agora, hoje 18°/30° e 4 dias seguintes com os códigos 0, 3, 63 e 95; relógio fixo em `2026-01-15T10:30:00-03:00` | sim |
| vazio | Sem local salvo | sim |
| erro | Local salvo, sem cache, Open-Meteo falso respondendo `500` | sim |
| erro-com-dado | Local salvo, primeira busca com os dados do `padrao`; depois o Open-Meteo falso passa a responder `500` e o teste toca em "Tentar de novo" | sim |
| carregando | Antes da primeira resposta | não — dura menos que a captura |
| desatualizado | Cache com 30 min ou mais ao abrir | não — dura só até a busca nova terminar; o mesmo rodapé aparece em `erro-com-dado` |

**Referência:** nenhuma (a origem visual é o `components/weather-forecast.tsx` do Focus Dock)

### painel-hoje
**Rota:** `/` (painel `"today"`)

**O que aparece:**
- O que as SPECs 12 e 13 definem, sem mudança visual, mais uma linha de clima resumido logo abaixo da data: ícone (20 px), temperatura atual (16 px, `tabular-nums`, `--foreground`), `↓ <mín>°` e `↑ <máx>°` (14 px, `tabular-nums`) e o nome do local (12 px, maiúsculas, `--muted-foreground`), numa linha só e com no máximo 28 px de altura (o link "Configurar" do estado sem local ocupa 44 px de alvo, mas a linha visível continua com 28 px).
- Sem local: "Local do clima não configurado." (12 px, `--muted-foreground`) e o link fantasma "Configurar".
- Sem dado por falha: "Clima indisponível." (12 px, `--destructive`). Com dado e falha: a linha com os dados e, no fim, "Desatualizado" ou "Erro ao atualizar" em 12 px.
- Tudo cabe em 667 × 375 px sem rolagem interna, mesmo com 4 relógios secundários, os dois blocos da #13 em falha e o clima em falha.

**Ações:**
- `Configurar` → vai para `/settings`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | O `padrao` da SPEC-13 mais o local e o Open-Meteo falso do `padrao` da tela `clima` | sim |
| vazio | O `vazio` da SPEC-13, sem local salvo | sim |
| erro | O `erro` da SPEC-13 mais local salvo, sem cache, com o Open-Meteo falso respondendo `500` | sim |
| agenda-encerrada | O da SPEC-13, mais o local e o Open-Meteo falso do `padrao` | sim |

**Referência:** nenhuma

### configuracoes
**Rota:** `/settings`

**O que aparece:**
- Os blocos existentes (Tema, Cor de ação, Painéis, Relógios) e, depois dos Relógios, o bloco `Local do clima`, num cartão (`--card`, fio `--border`).
- Quatro campos com rótulo visível acima (12 px, maiúsculas): `Nome do local` (`maxLength={40}`), `Latitude` e `Longitude` (lado a lado em paisagem, `inputMode="decimal"`) e `Fuso horário` (com o mesmo `<datalist>` de fusos comuns dos relógios). Todos com altura mínima de 44 px.
- Uma linha de ajuda em 12 px `--muted-foreground`: "Deixe os quatro campos vazios para não mostrar o clima."
- No bloco Painéis, o painel "Clima" aparece como os outros (visível, inicial, subir, descer).
- Botão "Salvar" e "Sair" como hoje.

**Ações:**
- Tocar em "Salvar" → envia tudo pela Server Action `savePreferences`, com o local junto.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Local `Brasília` salvo e os 2 relógios da SPEC-12 | sim |
| vazio | Sem local e sem relógios salvos | sim |
| erro | Envio com latitude `91` exibe a mensagem abaixo de "Salvar" | não — a mensagem segue o formato da SPEC-10, já capturado nas telas anteriores |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | A migração do Drizzle acrescenta a coluna nulável `weather_location` (`jsonb`) em `user_preferences`, aplicada por `make db-migrate` em dev, e `getUserPreferences`/`saveUserPreferences` leem e gravam o campo | db: `src/lib/preferences/store.db.test.ts`; manual: `make db-migrate` em dev |
| CA2 | `parsePreferences` devolve `weatherLocation: null` sem alerta para coluna nula ou sem linha; devolve o local para um objeto válido; e devolve `null` com `invalid` contendo `"weatherLocation"` para objeto com campo faltando, tipo errado, nome vazio ou com 41 caracteres, latitude fora de [-90, 90] ou longitude fora de [-180, 180] (os limites -90, 90, -180 e 180 são aceitos) ou fuso inválido | unitário: `src/lib/preferences/parse.test.ts` |
| CA3 | `parsePreferencesForm` aceita os quatro campos válidos (inclusive vírgula decimal e os limites exatos), grava `null` com os quatro vazios e recusa com a mensagem exata de "Regras" cada caso: um a três campos preenchidos, nome com 41 caracteres, latitude `90.0001`, `-90.0001`, `abc`, `Infinity` e `1e400`, longitude `180.0001` e `-180.0001`, fuso `Mars/Olympus` | unitário: `parse.test.ts` |
| CA4 | Com `weather_location` inválido no banco, `/` e `/settings` seguem utilizáveis, os painéis mostram "Local do clima não configurado." e o `PreferencesAlert` mostra a linha "Local do clima" com o link para `/settings` | unitário: `src/app/preferences-alert.test.tsx`; e2e: `e2e/weather.spec.ts` grava valor inválido no banco |
| CA5 | `GET /api/weather` com sessão e local salvo chama o Open-Meteo uma vez com os parâmetros de "Busca no Open-Meteo" e responde `200` com `{ location, current, today, days }`, temperaturas inteiras, condições mapeadas e no máximo 5 dias, com `Cache-Control: no-store` | unitário: `src/app/api/weather/route.test.ts` e `src/lib/weather/client.test.ts` com `fetch` simulado |
| CA6 | O mapa WMO segue a tabela de "Regras": cada faixa vira a condição dela, os limites das faixas (`51`, `67`, `80`, `82`, `71`, `77`, `95`, `99`) caem na faixa e um código fora delas (ex.: `4`, `100`, `-1`) vira `unknown` com o rótulo "Condição não informada", nunca "Céu limpo" | unitário: `src/lib/weather/conditions.test.ts` |
| CA7 | Arredondamento e sinal: `-0.4` vira `0°` (sem `-0`), `-2.6` vira `-3°`, `27.5` vira `28°`; do segundo dia em diante, um `null` em mínima ou máxima aparece como `--°` | unitário: `client.test.ts` e `src/components/weather/weather-panel.test.tsx` |
| CA8 | Falhas do Open-Meteo viram as respostas do ADR 0007, sem o corpo nem o `reason` dele: `5xx`, erro de rede ou mais de 10 s → `502` `weather_unavailable`; `429` → `429` `weather_rate_limited`; `400`, JSON inválido, arrays de tamanhos diferentes, zero dias, data fora de `AAAA-MM-DD` ou número não finito em `current` ou no primeiro dia → `502` `weather_invalid_response`; sem local salvo → `503` `weather_not_configured`, sem chamar o Open-Meteo; erro inesperado → `500` `internal` | unitário: `route.test.ts` e `client.test.ts` |
| CA9 | `fetchWeather` traduz `401` em `WeatherUnauthorizedError` (que estende o `UnauthorizedError` do runtime), os outros erros em `WeatherFetchError` com o código sem o prefixo `weather_`, e uma resposta `200` com latitude, longitude ou fuso diferentes do esperado em `WeatherFetchError("location_changed")` | unitário: `src/lib/weather/fetch-weather.test.ts` |
| CA10 | A chave da fonte é `weather-` mais 8 dígitos hex, igual para o mesmo local e diferente quando muda a latitude, a longitude ou o fuso; só o nome mudado mantém a chave; a fonte usa `refreshPolicies.weather` e `cache: true` | unitário: `src/lib/weather/source.test.ts` |
| CA11 | Em `/`, com local salvo e o Open-Meteo falso do estado `padrao`, o painel Clima mostra "BRASÍLIA", o ícone com `aria-label` "Parcialmente nublado", `28°`, `↓ 18°`, `↑ 30°`, cinco dias com o primeiro "Hoje" e o rodapé com o `SourceStatus` e a hora; tudo sem rolagem interna em 667 × 375 px (`scrollHeight <= clientHeight` no painel) | unitário: `weather-panel.test.tsx`; e2e: `e2e/weather.spec.ts` |
| CA12 | Em `/`, com o mesmo local, o painel Hoje mostra a linha resumida (ícone, `28°`, `↓ 18°`, `↑ 30°`, "BRASÍLIA") e o painel continua sem rolagem interna em 667 × 375 px com 4 relógios secundários, os blocos da #13 em falha e o clima em falha | unitário: `src/components/weather/weather-summary.test.tsx` e `today-panel.test.tsx`; e2e: `e2e/weather.spec.ts` |
| CA13 | Sem local salvo, os painéis Clima e Hoje mostram "Local do clima não configurado." com o link "Configurar" para `/settings`, e o Open-Meteo falso não recebe nenhuma chamada | unitário: `weather-panel.test.tsx`; e2e: `e2e/weather.spec.ts` confere as chamadas do servidor falso |
| CA14 | Com o Open-Meteo falso respondendo `500` e sem cache, o painel Clima mostra "O Open-Meteo não respondeu." e "Tentar de novo", o Hoje mostra "Clima indisponível.", nenhum número de temperatura aparece, e os painéis Agenda e Tarefas seguem com os dados do kairo falso | e2e: `e2e/weather.spec.ts` |
| CA15 | Depois de uma busca com sucesso, com o Open-Meteo falso passando a `500`, tocar em "Tentar de novo" mantém os dados anteriores na tela, com "Erro ao atualizar" e a mensagem no rodapé; com `429`, aparece "Limite do Open-Meteo atingido." sem "Tentar de novo" | unitário: `weather-panel.test.tsx`; e2e: `e2e/weather.spec.ts` |
| CA16 | Troca de local: depois de ver o clima de Brasília, salvar em `/settings` o local `Lisboa` (`38.72`, `-9.14`, `Europe/Lisbon`) e voltar para `/` não mostra em nenhum momento o nome, as temperaturas ou o cache de Brasília no painel Clima; a chamada seguinte ao Open-Meteo falso leva as coordenadas e o fuso de Lisboa | e2e: `e2e/weather.spec.ts`, com o Open-Meteo falso respondendo temperaturas diferentes por latitude |
| CA17 | A fonte só busca com o painel Clima ou o Hoje visível: com o carrossel no painel Tarefas, avançar o relógio do navegador 16 min não gera chamada ao Open-Meteo falso; voltar ao Clima gera uma | unitário: o comportamento é do runtime (SPEC-9), conferido em `weather-panel.test.tsx` com o `PanelScope` inativo; e2e: `e2e/weather.spec.ts` com `page.clock` |
| CA18 | Em `/settings`, salvar o local grava `weather_location` no banco e a tela mostra os valores salvos ao recarregar; apagar os quatro campos e salvar grava `null`; o painel "Clima" aparece no bloco Painéis e pode ser ocultado, e oculto ele some do carrossel | unitário: `src/app/settings/settings-form.test.tsx`; e2e: `e2e/weather.spec.ts` |
| CA19 | Os quatro campos do local, o "Configurar" e o "Tentar de novo" têm alvo de pelo menos 44 px | e2e: `boundingBox()` em `e2e/weather.spec.ts` |
| CA20 | Entrada vazia ou inválida (inclusive texto malicioso): enviar só a latitude, latitude `abc`, fuso `Mars/Olympus` ou nome `<script>alert(1)</script>` em `/settings`; os três primeiros não gravam nada e mostram "Não foi possível salvar: <motivo>." em `role="alert"`; o nome com script é salvo e aparece como texto puro no painel Clima, sem executar nem virar elemento | e2e: `e2e/weather.spec.ts` |
| CA21 | Abuso de limite: nome com 41 caracteres (enviado sem o `maxLength`, pela adulteração do formulário), latitude `90.0001` ou longitude `-180.0001` não gravam nada e mostram a mensagem; nome com 40 caracteres, latitude `90` e longitude `-180` são gravados | e2e: `e2e/weather.spec.ts` |
| CA22 | Sessão ausente: sem sessão, `GET /api/weather` responde `401` `unauthorized` sem chamar o Open-Meteo falso, e `/settings` leva a `/login`; limpando os cookies antes de salvar o local, nada é gravado | unitário: `route.test.ts`; e2e: `e2e/weather.spec.ts` |
| CA23 | Duplo envio: dois toques seguidos em "Salvar" depois de mudar o local fazem um envio por vez ("Salvando…" desabilitado) e deixam no banco um único local, o do formulário | e2e: `e2e/weather.spec.ts` |
| CA24 | O Open-Meteo real nunca é chamado nos testes: o e2e sobe `e2e/fake-open-meteo.ts` e passa `OPEN_METEO_URL` para o servidor, e os unitários simulam o `fetch`; sem `OPEN_METEO_URL`, o cliente usa `https://api.open-meteo.com` | unitário: `src/lib/weather/config.test.ts`; manual: leitura do `playwright.config.ts` |
| CA25 | `make test`, `make lint`, `make e2e` e `make screenshots` verdes, gerando os pares `clima--padrao`, `clima--vazio`, `clima--erro`, `clima--erro-com-dado`, `painel-hoje--padrao`, `painel-hoje--vazio`, `painel-hoje--erro`, `painel-hoje--agenda-encerrada`, `configuracoes--padrao` e `configuracoes--vazio`, cada um em `--celular` e `--computador`; nenhum `.tsx` com cor hex solta | manual: saída dos comandos, arquivos em `screenshots/` e `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o skopia tem usuário único sem cadastro (ADR 0002), `/api/weather` não recebe parâmetro e lê o local da sessão, e `savePreferences` usa só o `user.id` da sessão.

## Fora de escopo
- Modo noturno e clima em baixo consumo (#25).
- Mapa Windy (item 19 do fatiamento).
- Previsão por hora, chance de chuva, vento e umidade (recomendação da triagem).
- Busca da cidade pelo nome (geocodificação do Open-Meteo) (recomendação da triagem).
- Frases que cruzam o clima por hora com o próximo compromisso, como no Focus Dock (recomendação da triagem).
- Unidade em Fahrenheit e escolha de unidade.
- Voz.

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts`: coluna `weatherLocation: jsonb("weather_location")` (nulável) em `userPreferences`, com o comentário da forma.
- `drizzle/0003_<nome>.sql` e `drizzle/meta/`: migração gerada por `make db-generate`.
- `src/lib/preferences/weather-location.ts` (novo, puro): tipo `WeatherLocation`, constantes `MAX_WEATHER_LOCATION_NAME_LENGTH = 40`, `isWeatherLocation(value)` (validação da leitura) e `parseCoordinate(raw, min, max)` (vírgula ou ponto, finito, limites inclusivos), com testes em `weather-location.test.ts`.
- `src/lib/preferences/parse.ts` e `parse.test.ts`: `"weatherLocation"` em `InvalidField`, `weatherLocation?: unknown` em `PreferencesRow`, `weatherLocation: WeatherLocation | null` em `Preferences`; leitura em `parsePreferences` e os campos `weatherName`, `weatherLatitude`, `weatherLongitude` e `weatherTimeZone` em `parsePreferencesForm`.
- `src/lib/preferences/store.ts` e `store.db.test.ts`: `weatherLocation` no `select`, no `insert` e no `update`.
- `src/app/preferences-alert.tsx` e `preferences-alert.test.tsx`: `weatherLocation: { name: "Local do clima", fallback: "nenhum local configurado" }` em `FIELDS`.
- `src/lib/weather/` (novo):
  - `types.ts` (sem `server-only`): `WeatherCondition`, `WeatherResponse`, `WeatherDay`.
  - `conditions.ts` (puro): `conditionFromWmo(code: number | null): WeatherCondition` e `CONDITION_LABELS` em português.
  - `config.ts` (`server-only`): `readOpenMeteoUrl(env = process.env)`, lido a cada chamada; vazio vale `https://api.open-meteo.com`, valor que não é URL `http:`/`https:` vira `WeatherError("not_configured")`.
  - `errors.ts` (`server-only`): `WeatherError` com código `not_configured | rate_limited | unavailable | invalid_response`, mensagens fixas.
  - `client.ts` (`server-only`): `getForecast(location, { signal, fetcher? })` monta a URL, aplica o tempo limite de 10 s (`AbortSignal.any` com o `signal` da requisição e `AbortSignal.timeout(10_000)`), valida a forma à mão (sem biblioteca, como `src/lib/kairo/client.ts`) e devolve `WeatherResponse`.
  - `location-key.ts` (puro): `weatherLocationKey(location)` com FNV-1a de 32 bits.
  - `fetch-weather.ts` (navegador): `fetchWeather(expected: WeatherLocation, signal)`, `WeatherUnauthorizedError` e `WeatherFetchError`, no molde de `src/lib/agenda/fetch-agenda.ts`.
  - `source.ts`: `getWeatherSource(location)` com um `Map` por chave, `defineSource({ key: weatherLocationKey(location), fetcher, ...refreshPolicies.weather, cache: true })`.
  - Testes ao lado: `conditions.test.ts`, `config.test.ts`, `client.test.ts`, `location-key.test.ts`, `fetch-weather.test.ts`, `source.test.ts`.
- `src/app/api/weather/route.ts` e `route.test.ts` (novos): `GET`, `dynamic = "force-dynamic"`, `requireSession()` (falha → `401` `unauthorized`), lê o local por `getUserPreferences` + `parsePreferences`, local nulo → `503` `weather_not_configured`, chama `getForecast` com `request.signal` e traduz `WeatherError` pela tabela do ADR 0007, no molde de `src/app/api/agenda/route.ts`.
- `src/components/weather/` (novo, `"use client"`):
  - `weather-icon.tsx`: `WeatherIcon({ condition, className })`, SVG inline com `currentColor` para as 8 condições, `role="img"` e `aria-label` do `CONDITION_LABELS`.
  - `weather-panel.tsx` e `weather-panel.test.tsx`: `WeatherPanel({ location })`; sem local, a mensagem e o link; com local, `useSource(getWeatherSource(location))`, as duas áreas, o rodapé com `SourceStatus` e as falhas de "Regras".
  - `weather-summary.tsx` e `weather-summary.test.tsx`: `WeatherSummary({ location })`, a linha do painel Hoje, assinando a mesma fonte.
- `src/components/today/today-panel.tsx` e `today-panel.test.tsx`: nova prop `weatherLocation: WeatherLocation | null` e o `WeatherSummary` logo abaixo da data, sem mudar o resto do layout das SPECs 12 e 13.
- `src/app/panels.tsx` e `src/app/page.tsx`: `buildPanelRegistry` recebe as preferências necessárias (`clocks` e `weatherLocation`) e acrescenta `{ id: "weather", title: "Clima", content: <WeatherPanel location={...} /> }` depois de `"tasks"`; `panelIds` e `defaultPanelConfig` passam a incluir `"weather"` pelo próprio registro. Uma configuração de painéis salva antes desta issue, sem `"weather"`, continua válida: o `resolvePanels` põe o Clima no fim.
- `src/app/settings/page.tsx`, `settings-form.tsx` e `settings-form.test.tsx`: prop `weatherLocation` e o bloco `Local do clima`, reaproveitando o `<datalist>` de `COMMON_TIMEZONES`.
- `docs/design.md`: acrescentar, sem reformatar o resto, uma nota "Painel Clima" (tamanhos de ícone e temperatura) e o bloco "Local do clima" em "Tela de configurações", com uma linha no histórico.
- `.env.example`, `compose.yaml` e `README.md`: variável opcional `OPEN_METEO_URL`, vazia, com comentário de que vazia vale a API pública.
- `e2e/fake-open-meteo.ts` (novo) e `e2e/open-meteo.ts` (novo): servidor falso na porta 3102, sem dependências, no molde de `e2e/fake-kairo.ts`, com `/v1/forecast`, controle `/__control/state` (`{ status?, forecasts?: Record<latitude, corpo> }`), `/__control/calls` e `/__control/reset`, e os ajudantes `setOpenMeteoState`, `openMeteoCalls`, `resetOpenMeteo` e `openMeteoForecast(...)`.
- `playwright.config.ts` e `playwright.telas.config.ts`: mais um `webServer` com o servidor falso e `OPEN_METEO_URL` no ambiente do app.
- `e2e/db.ts`: `setPreferences` aceita `weatherLocation`.
- `e2e/weather.spec.ts` (novo): CA4 e CA11 a CA23.
- `e2e/telas/clima.spec.ts` (novo), `e2e/telas/painel-hoje.spec.ts` e `e2e/telas/configuracoes.spec.ts`: os estados de `## Telas`, capturados pelo alvo `make screenshots` (guia da fábrica `docs/guias/telas-e-screenshots.md`).

**Dados:**
```
user_preferences (coluna nova)
  ...
  weather_location  jsonb null  -- { name: string, latitude: number, longitude: number, timeZone: string }
```
Sem dado a migrar: as linhas existentes ficam com `null`, que vale "nenhum local" sem alerta.

**Interfaces:**
- `type WeatherLocation = { name: string; latitude: number; longitude: number; timeZone: string }`
- `type WeatherCondition = "clear" | "partly-cloudy" | "clouds" | "fog" | "rain" | "snow" | "thunderstorm" | "unknown"`
- `type WeatherDay = { date: string; condition: WeatherCondition; min: number | null; max: number | null }`
- `type WeatherResponse = { location: { latitude: number; longitude: number; timeZone: string }; current: { temperature: number; condition: WeatherCondition }; today: { min: number; max: number }; days: WeatherDay[] }` (o nome do local não vai na resposta: vem das preferências da página)
- `GET /api/weather` → `200 WeatherResponse` ou `{ error }` com os status do ADR 0007: `401 unauthorized`, `503 weather_not_configured`, `429 weather_rate_limited`, `502 weather_unavailable`, `502 weather_invalid_response`, `500 internal`.
- `WeatherPanel({ location }: { location: WeatherLocation | null })`, `WeatherSummary({ location })`, `TodayPanel({ clocks, weatherLocation })`, `SettingsForm` com a prop `weatherLocation`.

**Decisões:**
- Painel Clima com nome do local, temperatura atual, ícone, mínima e máxima de hoje, 5 dias e hora da última atualização, sem previsão por hora (recomendação da triagem) — é o que o `weather-forecast.tsx` do Focus Dock mostra, ponto de partida de UX do PRD. Alternativa descartada: acrescentar horas, chance de chuva, vento e umidade.
- Local em Configurações com nome, latitude, longitude e fuso IANA, gravados no "Salvar" junto com as outras preferências (recomendação da triagem) — são os campos do `settings-panel.tsx` do Focus Dock e seguem o ADR 0005. Alternativa descartada: buscar a cidade pelo nome na geocodificação do Open-Meteo.
- Sem local padrão: o clima mostra que falta configurar, com link para Configurações (recomendação da triagem) — as preferências são recriadas à mão (D5 em `docs/levantamento/decisoes.md`) e os relógios da SPEC-12 também começam vazios. Alternativa descartada: um local fixo de fábrica, como no Focus Dock.
- Clima resumido no painel Hoje nesta issue, com nome do local, temperatura atual, ícone e mínima e máxima de hoje, sem as frases do Focus Dock (recomendação da triagem) — o F1 o exige e nenhum outro item do M3 o cobre. Alternativa descartada: outra issue só para o resumo.
- Na falha, o último dado como desatualizado ou o estado de erro, nunca previsão inventada, sem derrubar os outros painéis (recomendação da triagem) — o PRD pede "estado de erro visível" e o ADR 0004 manda o clima usar o cache de leitura. Alternativa descartada: os dados de exemplo que o Focus Dock devolve na falha.
- Política `weather` existente, com cache de leitura e só com o painel visível, e a busca por um route handler protegido que lê o local salvo (recomendação da triagem) — segue o F11 e os ADRs 0006 e 0007. Alternativa descartada: o navegador chamar o Open-Meteo direto.
- Local guardado numa coluna `jsonb` só (`weather_location`), validada pela forma ao ler — os quatro campos valem juntos e o ADR 0005 já usa `jsonb` para preferência estruturada (`panels`, `clocks`). Alternativa descartada: quatro colunas, que permitiriam um local pela metade no banco.
- Chave da fonte derivada das coordenadas e do fuso, e o nome lido das preferências da página — o cache de um local nunca aparece para outro e trocar só o nome não perde o cache. Alternativa descartada: chave fixa `weather` com o cache apagado ao salvar, que depende de o salvar acontecer no mesmo navegador.
- Ícones em SVG inline num componente próprio, com `currentColor` — são 8 desenhos simples, sem dependência nova, e seguem os tokens de cor. Alternativa descartada: o `lucide-react`, que o Focus Dock usa, mas entraria só para isso.
- Validação da resposta do Open-Meteo à mão, sem `zod` — o projeto não tem biblioteca de validação e o cliente do kairo já valida assim. Alternativa descartada: acrescentar o `zod` só para esta resposta.
- Endereço do Open-Meteo em `OPEN_METEO_URL`, opcional, com a API pública como padrão — o e2e precisa apontar para o servidor falso, e o Open-Meteo não tem segredo (o ADR 0006 trata de segredo). Alternativa descartada: endereço fixo no código e `fetch` simulado no e2e, que não testaria o build de produção de ponta a ponta.
- Erro de local ausente como `503` `weather_not_configured` — é a linha "integração sem configuração" do ADR 0007, e o painel já sabe do local pela página, então a rota só responde isso por corrida. Alternativa descartada: `200` com `{ configured: false }`, que misturaria dado e falha no mesmo formato.

**Fontes da documentação:**
- Open-Meteo Forecast API — Context7 `/websites/open-meteo_en` (`/v1/forecast`: `current`, `daily`, `timezone`, `forecast_days`, erro `400` `{ error, reason }`, campo `utc_offset_seconds`). Serviço sem versão.
- Drizzle ORM 0.45.4 — já consultado na SPEC-10 (Context7 `/drizzle-team/drizzle-orm/0.45.4`, `jsonb` e `onConflictDoUpdate`); o desenho repete o uso da coluna `clocks`.
- Next.js 16.4.6 — route handlers e Server Actions repetem os usos de `src/app/api/agenda/route.ts` e `src/app/settings/actions.ts`; sem API nova, não verificada nesta etapa.
- React 19.3.1 — não verificada; só `useSource`, `useState` e `useEffect`, já usados no projeto.
- Playwright 1.65.1 — não verificada; `page.clock`, `webServer` múltiplo e `boundingBox` já usados em `e2e/` e no `playwright.config.ts`.
- `AbortSignal.any` e `AbortSignal.timeout` — API padrão do Node 26 e dos navegadores, não verificada.
- gh — não citado no desenho técnico.

**ADR:** nenhum (segue os ADRs 0004, 0005, 0006 e 0007).

## Testes
- **Unitários (`make test`, projeto `unit`):**
  - `src/lib/preferences/weather-location.test.ts` e `parse.test.ts`: CA2 e CA3, com os limites exatos e os de fora.
  - `src/app/preferences-alert.test.tsx`: a linha "Local do clima" (CA4).
  - `src/lib/weather/conditions.test.ts`: as faixas e os limites do WMO e o `unknown` (CA6).
  - `src/lib/weather/config.test.ts`: padrão, URL própria e URL inválida (CA24).
  - `src/lib/weather/client.test.ts`: parâmetros da URL, forma válida, arredondamento, 1 a 5 dias, `null` nos dias seguintes, cada falha e o tempo limite (CA5, CA7, CA8).
  - `src/app/api/weather/route.test.ts`: sem sessão, sem local, sucesso e a tradução de cada `WeatherError` (CA5, CA8, CA22).
  - `src/lib/weather/location-key.test.ts` e `source.test.ts`: chave e política (CA10).
  - `src/lib/weather/fetch-weather.test.ts`: `401`, códigos e `location_changed` (CA9).
  - `src/components/weather/weather-panel.test.tsx`, `weather-summary.test.tsx` e `src/components/today/today-panel.test.tsx`: sem local, padrão, falha sem dado, falha com dado, `429` sem "Tentar de novo", `--°` e o `PanelScope` inativo (CA7, CA11 a CA15, CA17).
  - `src/app/settings/settings-form.test.tsx`: os quatro campos, valores iniciais e o painel Clima no bloco Painéis (CA18).
- **Banco (`make test`, projeto `db`):** `src/lib/preferences/store.db.test.ts` grava e lê `weather_location`, inclusive `null` (CA1).
- **Ponta a ponta (`make e2e`):** `e2e/weather.spec.ts`, com o Open-Meteo falso e o kairo falso, cobre CA4 e CA11 a CA23.
- **Screenshots (`make screenshots`):** `e2e/telas/clima.spec.ts`, `painel-hoje.spec.ts` e `configuracoes.spec.ts` geram os pares do CA25.

## Passos de produção
- Aplicar a migração `drizzle/0003_*` no banco de produção pelo runbook (`tools/migrate.mjs` da imagem, ADR 0002), antes ou junto do deploy desta versão.
- Depois do deploy, preencher o local do clima em Configurações (as preferências são recriadas à mão, D5).

## Riscos e dúvidas
- A #13 muda o mesmo `today-panel.tsx` e as mesmas capturas do painel Hoje. Esta implementação começa só depois de a #13 entrar na `main`, com a branch atualizada; o CA12 e os estados `painel-hoje` assumem o layout da SPEC-13.
- O espaço do painel Hoje é o limite mais apertado: se a linha de 28 px não couber com 4 relógios e os blocos da #13 em falha, a implementação para e reporta na issue em vez de encolher os blocos das outras specs.
- O Open-Meteo devolve a coordenada do centro da célula da grade, não a pedida: o `location_changed` compara com a coordenada que o skopia mandou (devolvida pela própria rota), nunca com a do Open-Meteo.

## Histórico
- 2026-11-26: criação.
- 2026-11-26: aprovada.
