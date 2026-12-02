# SPEC-41: Mapa Windy embutido

**Issue:** #41 · **PRD:** F9 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-12-02

> [!WARNING]
> **Escalonamento normativo — Licenciamento do Windy (A5):** Os [Termos de Uso do Windy](https://account.windy.com/agreements/windy-terms-of-use) destinam *Free Services* a uso pessoal privado, mas na seção *Windy and Webcam embeddable widget* declaram: *"Embeddable widgets are intended for media use and are available at windy.com/widgets and via the webcam detail and Share button. The Windy logo must be present and clickable (leading to the Windy Website), and they are not allowed to be used by weather apps and other commercial websites."* O uso anterior do widget oficial na aplicação predecessora (Focus Dock) é registrado como **evidência de viabilidade técnica**, **não** como comprovação de licença. Embora o skopia seja um painel pessoal, privado, não comercial e não concorrente do Windy, a redação literal (*"intended for media use"*) mantém uma ambiguidade normativa residual. **Não se presume autorização do fornecedor nem se altera a arquitetura por causa dessa ambiguidade**: a aprovação (`spec-aprovada`) e a implementação permanecem bloqueadas até decisão explícita do mantenedor sobre o risco contratual restante.

## Contexto
O PRD do skopia define o painel **Mapa Windy (F9)** como parte obrigatória do MVP (item 19 do fatiamento, marco M4), exibindo o mapa meteorológico oficial do Windy embutido no carrossel de painéis (667 × 375 px em paisagem). A decisão `docs/levantamento/decisoes.md` ("Só um iframe") prevê exclusivamente o widget oficial em `<iframe>`, e a aplicação anterior ao skopia já utilizava esse `iframe` oficial (evidência de viabilidade técnica, não de licença). Por decisão do mantenedor, o skopia permanece como painel pessoal, privado, não comercial e não concorrente do Windy, sem Map Forecast API, Point Forecast API, SDK, credenciais/chaves ou mapa meteorológico próprio. Esta spec consolida as respostas da triagem, os ajustes técnicos A1–A4 (arquitetura, segurança, ciclo de vida e testabilidade) e a análise conclusiva do enquadramento normativo (A5).

## Análise de enquadramento e licenciamento (A5)
1. **Restrições a aplicações meteorológicas concorrentes e sites comerciais:** As cláusulas *Free Services* (*"intended to be used by private persons only. All other institutions are demanded to use the Paid Services"*) e *Windy and Webcam embeddable widget* (*"not allowed to be used by weather apps and other commercial websites"*) visam impedir a exploração comercial, institucional ou a criação de produtos meteorológicos concorrentes/derivados sobre o widget gratuito.
2. **Enquadramento do skopia (painel pessoal multifuncional):** O skopia é um painel de mesa pessoal, privado (usuário único autenticado, sem cadastro aberto), não comercial e multifuncional (relógio, agenda, tarefas, pomodoro, clima e mapa), que apenas incorpora o `<iframe>` oficial sem modificações, preservando marca, atribuição, link clicável e controles nativos do Windy. Não concorre com o Windy nem redistribui dados meteorológicos como serviço a terceiros.
3. **Parecer sobre o impedimento restante:** Apesar de o skopia não se enquadrar como site comercial nem como aplicativo meteorológico concorrente, a frase *"Embeddable widgets are intended for media use"* não fornece autorização expressa e inequívoca para incorporação em aplicação web pessoal que também possui painel de clima. O impedimento restante é exclusivamente **normativo/contratual** (não técnico): não se presume autorização do fornecedor e não se altera a arquitetura (mantém-se exclusivamente o `<iframe>` oficial), cabendo ao mantenedor decidir, antes de aplicar `spec-aprovada`, se assume o risco dessa ambiguidade textual para uso privado pessoal ou se busca confirmação formal junto ao Windy.

## Objetivo
Exibir o painel Mapa Windy (`windy`) no carrossel do skopia com o widget oficial do Windy centralizado em `weatherLocation`, desmontado fora de tela/modo noturno/aba oculta e com fallback explícito em caso de indisponibilidade, condicionado à confirmação humana do licenciamento antes da implementação.

## Comportamento esperado
1. **Registro e configurações:** O painel `windy` ("Mapa Windy") passa a integrar `buildPanelRegistry` em `src/app/panels.tsx`, podendo ser reordenado, ocultado ou definido como inicial em `/settings` (SPEC-8, SPEC-10).
2. **Localização não configurada:** Quando `weatherLocation` for `null`, o painel exibe `"Local do clima não configurado."` e o link `"Configurar"` apontando para `/settings`, no mesmo padrão do `WeatherPanel` (SPEC-24). Não cria uma segunda configuração de localização nem solicita geolocalização ao navegador.
3. **Montagem sob demanda e baixo consumo:** Quando `weatherLocation` estiver configurado, o `<iframe>` do Windy é montado **somente** enquanto todas as condições abaixo forem verdadeiras simultaneamente:
   - o painel `windy` é o painel ativo do carrossel (`PanelScope.current === true`);
   - o modo noturno não está ativo (`nightModeActive === false`);
   - a aba/aplicação está visível (`document.visibilityState === "visible"`).
   Ao sair do painel, ativar o modo noturno ou ocultar a aba, o `<iframe>` é desmontado imediatamente. A desmontagem do `<iframe>` encerra seu contexto de navegação e evita renderização e novas requisições futuras em segundo plano, embora não garanta o cancelamento imediato de toda requisição de rede já iniciada anteriormente pelo navegador. Ao retornar, o `<iframe>` é remontado nas coordenadas e camada iniciais (`wind`), sem persistir zoom, posição ou camada alterados internamente.
4. **URL do embed, segurança de origem e privacidade (A1):** Em produção, a única origem aceita é `https://embed.windy.com` (`https://embed.windy.com/embed.html`). Endpoints alternativos (`http://127.0.0.1:<porta>` ou `http://localhost:<porta>`) são aceitos **exclusivamente** em ambientes de teste controlados (`NODE_ENV === "test"` ou variável explícita de execução E2E), rejeitando qualquer outra origem, URLs com credenciais embutidas, query/fragmento arbitrários na base ou URLs de mesma origem do skopia (para impedir execução de conteúdo próprio sob `sandbox="allow-scripts allow-same-origin"`). Os parâmetros `latitude` (`[-90, 90]`) e `longitude` (`[-180, 180]`) são validados como números finitos antes de compor `lat`, `lon`, `detailLat`, `detailLon`, `overlay=wind`, `product=ecmwf`, `level=surface`, `zoom=8` e `type=map` via `URL`/`URLSearchParams`. Em `next.config.ts`, a diretiva `frame-src` de `Content-Security-Policy` restringe `<iframe>` à origem oficial `https://embed.windy.com` em produção (ou à origem validada de `WINDY_EMBED_URL` em teste controlado). As coordenadas configuradas em `weatherLocation` são transmitidas diretamente pelo navegador ao serviço externo (`embed.windy.com`).
5. **Controles nativos, marca e acessibilidade (A4):** Toda interação de arrasto, zoom e troca de camada ocorre pelos controles nativos dentro do `<iframe>`, sem interceptação de gestos pelo carrossel e sem controles próprios de camada/previsão no skopia. O `<iframe>` recebe `title="Mapa meteorológico Windy"`. Os controles do painel (`"Tentar novamente"`, `"Abrir no Windy"` e `"Configurar"`), as setas laterais (`z-10`), os pontos do rodapé (`z-10`) e `"Configurações"` (`z-20`) possuem alvo de toque mínimo de `44 × 44 px` (`min-h-11`), anel de foco visível de `3 px` em `--ring` com `offset` de `2 px` (`docs/design.md`), navegação sequencial por teclado (`Tab`/`Shift+Tab`) sem aprisionamento de foco, e área reservada sem sobreposição indevida sobre o `<iframe>` (que preserva marca e link clicável do Windy).
6. **Ciclo de vida, carregamento, timeout e indisponibilidade (A2):**
   - Cada montagem possui um identificador monotônico (`mountId`), incrementado ao montar inicialmente, ao clicar em `"Tentar novamente"` ou quando `weatherLocation.latitude` / `weatherLocation.longitude` forem alterados (forçando remontagem limpa com a nova URL).
   - Ao iniciar uma montagem vigente, o painel entra em estado de carregamento (`"Carregando mapa do Windy…"`) e agenda um temporizador de **15 segundos** vinculado a esse `mountId`.
   - **Cancelamento e descarte:** o temporizador ativo é cancelado (`clearTimeout`) imediatamente ao desmontar o painel/`<iframe>` (saída do painel, modo noturno ou aba oculta) e quando `onLoad` disparar para o `mountId` vigente. Qualquer evento `onLoad` ou callback de timeout proveniente de um `mountId` anterior ao vigente é descartado.
   - **Comportamento de `onLoad` após timeout:** se o `onLoad` da montagem vigente ocorrer após o timeout de 15 s já ter exibido o aviso de demora, o aviso de timeout e o indicador de carregamento são encerrados. Em nenhuma hipótese `onLoad` é tratado ou exibido como confirmação de disponibilidade interna do Windy.
   - **Reinicialização segura:** `"Tentar novamente"` limpa o temporizador pendente, zera o aviso de timeout, volta ao estado de carregamento, incrementa `mountId` e inicia novo timeout de 15 s.
   - As ações `"Tentar novamente"` e `"Abrir no Windy"` (`target="_blank"` com `rel="noopener noreferrer"` para `https://www.windy.com/<lat>/<lon>`) ficam acessíveis desde o estado configurado, inclusive após `onLoad`, sem polling nem retentativas automáticas infinitas; uma falha no Windy não afeta os demais painéis.
   - Se os 15 s expirarem antes de `onLoad` para o `mountId` vigente, o painel exibe `"O mapa do Windy demorou para responder."` mantendo `"Tentar novamente"` e `"Abrir no Windy"` acessíveis.

## Telas
### mapa-windy
**Rota:** `/` (painel `windy` no carrossel)

**O que aparece:**
- Quando `weatherLocation` é `null`: texto `"Local do clima não configurado."` e link `"Configurar"` (`/settings`), centralizados, sem `<iframe>`.
- Quando `weatherLocation` está configurado:
  - Barra discreta de ações no topo/rodapé útil (fora da área das setas `z-10`, dos pontos `z-10` e do link `"Configurações"` `z-20`) com o botão `"Tentar novamente"` e o link `"Abrir no Windy"`;
  - Contêiner do mapa ocupando a área útil restante com o `<iframe>` do Windy;
  - Indicador de carregamento (`"Carregando mapa do Windy…"`) enquanto `onLoad` não dispara dentro dos 15 s;
  - Aviso de timeout (`"O mapa do Windy demorou para responder."`) caso o temporizador de 15 s expire sem `onLoad`.

**Ações:**
- Clicar em `"Configurar"` (estado vazio) → navega para `/settings`.
- Arrastar / tocar dentro do `<iframe>` → movimenta e opera o mapa nativo do Windy.
- Clicar nas setas laterais, nos pontos do rodapé ou usar `←`/`→` (fora do foco interno do `<iframe>`) → navega para o painel anterior/próximo e desmonta o `<iframe>`.
- Clicar em `"Tentar novamente"` → remonta o `<iframe>` (incrementando chave de montagem) e reinicia o timeout de 15 s.
- Clicar em `"Abrir no Windy"` → abre `https://www.windy.com/<lat>/<lon>` em nova aba.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | `weatherLocation` configurado, painel `windy` ativo e servidor falso de embed respondendo `200 OK` | sim |
| vazio | `weatherLocation` ausente (`null`) e painel `windy` ativo | sim |
| carregando | `weatherLocation` configurado antes do evento `onLoad` do `<iframe>` | não — transitório durante o carregamento inicial do `<iframe>` |
| erro | `weatherLocation` configurado com resposta atrasada além de 15 s no servidor falso de embed | sim |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | O painel `windy` ("Mapa Windy") integra `panelRegistry` / `panelIds` e aparece em `/` e `/settings` conforme ordem e visibilidade configuradas. | unitário — `src/app/panels.test.tsx` e `src/lib/preferences/parse.test.ts` |
| CA2 | Com `weatherLocation` igual a `null`, o painel exibe `"Local do clima não configurado."`, o link `"Configurar"` para `/settings` e não renderiza `<iframe>`. | unitário e e2e — `src/components/windy-map/windy-map-panel.test.tsx` e `e2e/windy-map.spec.ts` |
| CA3 | Com `weatherLocation` configurado, o `<iframe>` é montado apenas quando o painel está ativo, fora do modo noturno e com `visibilityState === "visible"`, desmontando ao sair do painel, ativar modo noturno ou ocultar a aba (via simulação determinística de `visibilityState`/`visibilitychange`) e remontando quando `weatherLocation` mudar. | unitário e e2e — `src/components/windy-map/windy-map-panel.test.tsx` e `e2e/windy-map.spec.ts` |
| CA4 | `readWindyEmbedUrl` aceita apenas `https://embed.windy.com/embed.html` em produção (e loopback apenas em teste controlado), rejeita origens inesperadas, mesma origem do skopia, credenciais na URL e coordenadas inválidas; `<iframe>` usa `title="Mapa meteorológico Windy"`, `referrerPolicy="no-referrer"` e `sandbox` restrito, e `next.config.ts` define `frame-src` coerente. | unitário — `src/lib/windy/config.test.ts` e `src/components/windy-map/windy-map-panel.test.tsx` |
| CA5 | Durante o carregamento e após `onLoad`, as ações `"Tentar novamente"` e `"Abrir no Windy"` permanecem acessíveis; `onLoad` cancela apenas o timeout do `mountId` vigente, descarta eventos de montagens anteriores e não exibe confirmação falsa de disponibilidade interna. | unitário e e2e — `src/components/windy-map/windy-map-panel.test.tsx` e `e2e/windy-map.spec.ts` |
| CA6 | Se `onLoad` não ocorrer em 15 segundos, exibe `"O mapa do Windy demorou para responder."` mantendo `"Tentar novamente"` (reinicialização segura com novo `mountId` e novo timeout) e `"Abrir no Windy"`; o timeout é cancelado ao desmontar e, se `onLoad` vigente ocorrer após timeout, o aviso é encerrado. | unitário e e2e — `src/components/windy-map/windy-map-panel.test.tsx` e `e2e/windy-map.spec.ts` |
| CA7 | Os controles do painel (`"Tentar novamente"`, `"Abrir no Windy"`, `"Configurar"`), do carrossel e `"Configurações"` mantêm alvo de toque ≥ 44 px, foco visível (`--ring`), navegação por teclado (`Tab`/`Shift+Tab` e `←`/`→` fora do `iframe`) e ausência de aprisionamento de foco em 667 × 375 px e 390 × 844 px. | unitário e e2e — `src/components/windy-map/windy-map-panel.test.tsx` e `e2e/windy-map.spec.ts` |
| CA8 | O alvo `make screenshots` gera os pares de captura `mapa-windy--padrao`, `mapa-windy--vazio` e `mapa-windy--erro` em `celular` e `computador`. | e2e — `e2e/telas/mapa-windy.spec.ts` (`make screenshots`) |
| CA9 | Homologação em navegador real do embed oficial (`https://embed.windy.com/embed.html`): exibição do mapa, marca e link clicável do Windy preservados, controles nativos, navegação por toque e teclado, foco visível, ausência de aprisionamento de foco, alvos ≥ 44 px, desmontagem no modo noturno e troca real de aba oculta/visível. | manual — verificar em navegador real apontando para `https://embed.windy.com/embed.html` antes do merge/entrega |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o painel não recebe nem expõe IDs por rota/API e lê apenas `weatherLocation` da sessão autenticada; entrada vazia ou inválida (inclusive texto malicioso) — o painel não recebe campos digitados pelo usuário (usa `weatherLocation` já validado em `/settings`); sessão expirada ou ausente — a rota `/` já é protegida por `src/proxy.ts` (SPEC-6); duplo envio — o painel não cria nem altera dados no servidor; abuso de limite — não há regra com limite de tamanho, quantidade ou frequência no painel (15 s é apenas timeout local de UI).

## Fora de escopo
- Controles próprios no skopia para troca de camada, zoom, busca ou previsão meteorológica.
- Segunda configuração de localização ou solicitação de geolocalização ao navegador.
- Persistência de posição, zoom ou camada selecionados dentro do `<iframe>`.
- Verificação periódica externa (polling) ou retentativas automáticas infinitas.
- Contratação de API paga do Windy (`api.windy.com`) ou dependência de chave de API.
- Comandos de voz sobre camadas do mapa (F16 está fora do MVP).

## Desenho técnico
**Arquivos e módulos:**
- `src/lib/windy/config.ts` e `src/lib/windy/config.test.ts` — leitura/validação de `WINDY_EMBED_URL` (padrão `https://embed.windy.com/embed.html`), construção da URL de embed (`buildWindyEmbedUrl`) e do link externo (`buildWindyExternalUrl`).
- `src/components/windy-map/windy-map-panel.tsx` e `src/components/windy-map/windy-map-panel.test.tsx` — componente cliente do painel, controle de visibilidade (`usePanelScope`, `nightModeActive`, `document.visibilityState`), timeout de 15 s, estado vazio, `<iframe>` com `sandbox` e `referrerPolicy`, e ações `"Tentar novamente"` / `"Abrir no Windy"`.
- `src/app/panels.tsx` — inclusão do painel `{ id: "windy", title: "Mapa Windy", content: ... }` em `buildPanelRegistry`.
- `src/app/page.tsx` e `src/app/panel-deck.tsx` — passagem da URL base resolvida no servidor (`WINDY_EMBED_URL`) e do estado `nightModeActive` para o `WindyMapPanel` (via `buildPanelRegistry` ou contexto/prop).
- `next.config.ts` — avaliação e definição de cabeçalhos de segurança/CSP (`frame-src` restrito à origem configurada do embed quando aplicável) sem quebrar rotas existentes.
- `.env.example` — documentação da variável opcional `WINDY_EMBED_URL=`.
- `e2e/fake-windy.ts`, `e2e/windy.ts`, `playwright.config.ts`, `e2e/windy-map.spec.ts` e `e2e/telas/mapa-windy.spec.ts` — servidor falso local de embed para testes determinísticos e geração dos screenshots (`make screenshots`).

**Dados:** nenhuma alteração de banco de dados ou migração; reutiliza `preferences.weatherLocation` (`src/lib/preferences/weather-location.ts`, SPEC-24).

**Interfaces:**
- `readWindyEmbedUrl(env?: NodeJS.ProcessEnv): string` — retorna `https://embed.windy.com/embed.html` por padrão; aceita origem alternativa de loopback (`http://127.0.0.1` / `http://localhost`) **somente** em ambiente de teste controlado (`NODE_ENV === "test"` ou flag de E2E), rejeitando HTTP em produção, origens inesperadas, URLs com credenciais/query/fragmento ou mesma origem do skopia.
- `buildWindyEmbedUrl(baseUrl: string, location: WeatherLocation): string` — valida `baseUrl` e coordenadas finitas (`lat` em `[-90, 90]`, `lon` em `[-180, 180]`), anexando `lat`, `lon`, `detailLat`, `detailLon`, `overlay=wind`, `product=ecmwf`, `level=surface`, `zoom=8`, `type=map`.
- `buildWindyExternalUrl(location: WeatherLocation): string` — valida coordenadas e retorna `https://www.windy.com/<lat>/<lon>`.
- `<WindyMapPanel location={WeatherLocation | null} embedBaseUrl={string} nightModeActive={boolean} />` — lê `usePanelScope()?.current` e `document.visibilityState` para decidir a montagem do `<iframe>`, gerenciando `mountId`, cancelamento de timer e acessibilidade (`title`, alvos ≥ 44 px, foco visível).

**Decisões:**
- **Embed oficial gratuito em `<iframe>` sem API paga nem chave (recomendação da triagem, sujeita a confirmação normativa):** usar `embed.windy.com/embed.html` com camada inicial `wind` e controles nativos, mantendo marca e link clicável do Windy, conforme resposta do mantenedor e `docs/levantamento/decisoes.md`. Alternativa descartada: Windy Map Forecast API (`api.windy.com`) com chave paga. **Condição:** o mantenedor deve confirmar expressamente a aceitação da ambiguidade dos Termos de Uso antes de aplicar `spec-aprovada`.
- **URL parametrizável por `WINDY_EMBED_URL` (recomendação da triagem):** ler `WINDY_EMBED_URL` no servidor (seguindo o padrão de `OPEN_METEO_URL` em `src/lib/weather/config.ts`) e passar ao cliente para que Playwright use um servidor falso local determinístico sem rede externa. Alternativa descartada: depender de `embed.windy.com` no CI.
- **Permissões mínimas no `<iframe>` (`sandbox` e `referrerPolicy`, recomendação da triagem):** aplicar `referrerPolicy="no-referrer"` e `sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"` (o mínimo para o Leaflet/WebGL do Windy rodar e permitir abrir o link oficial da marca em nova aba sem enviar `Referer`). Avaliar `frame-src` em `next.config.ts` respeitando `WINDY_EMBED_URL`. Alternativa descartada: `iframe` sem `sandbox` nem `referrerPolicy`.
- **Sem `useSource` para o `<iframe>`:** o ciclo de vida de montagem/desmontagem reage diretamente a `PanelScope.current`, `nightModeActive` e `visibilitychange`, evitando polling periódico que recarregaria o mapa em loop. Alternativa descartada: envolver o `iframe` num `defineSource` com intervalo de refresh.

**Fontes da documentação:**
- `next` `16.4.6` e `react` `19.3.1` — `package.json` e padrões locais do projeto (`src/app/panel-deck.tsx`, `src/lib/weather/config.ts`).
- `@playwright/test` `1.65.1` — `package.json`, `playwright.config.ts`, `playwright.telas.config.ts` e `e2e/telas/clima.spec.ts`.
- Termos de Uso do Windy — `https://account.windy.com/agreements/windy-terms-of-use` (consultado em 2026-12-02).

**ADR:** nenhum

## Testes
- **Unitários (`make test`):**
  - `src/lib/windy/config.test.ts`: testa `readWindyEmbedUrl` (vazio → `https://embed.windy.com/embed.html`; loopback aceito somente em ambiente de teste controlado) e **testes negativos** (HTTP fora de teste, origem externa arbitrária, mesma origem do skopia, credenciais/query/fragmento na URL base); testa `buildWindyEmbedUrl` (`lat`, `lon`, `overlay=wind` e rejeição de `NaN`/`Infinity`/fora de faixa) e `buildWindyExternalUrl`.
  - `src/components/windy-map/windy-map-panel.test.tsx`: testa estado vazio (`Local do clima não configurado.` + link `/settings` sem `<iframe>`), montagem/desmontagem por `PanelScope.current`, `nightModeActive` e simulação determinística de `document.visibilityState === "hidden"` + `visibilitychange`, remontagem ao alterar `weatherLocation`, cancelamento de timeout ao desmontar e ao disparar `onLoad` vigente, descarte de `onLoad`/timeout de `mountId` anterior, comportamento de `onLoad` após timeout, reinicialização segura em `"Tentar novamente"`, atributos `title`, `sandbox`, `referrerPolicy`, foco visível, navegação por teclado sem aprisionamento de foco e ausência de confirmação falsa de disponibilidade após `onLoad`.
  - `src/app/panels.test.tsx` / `src/lib/preferences/parse.test.ts`: atualizados para incluir `"windy"` em `panelIds`.
- **Ponta a ponta (`make e2e` e `make screenshots`):**
  - `e2e/windy-map.spec.ts`: usando servidor falso local via `WINDY_EMBED_URL` em ambiente de teste controlado, valida estado vazio, montagem ao navegar para o painel, desmontagem ao sair do painel, ao entrar no modo noturno e ao simular aba oculta (`visibilityState = "hidden"` + `visibilitychange`), acessibilidade (alvos ≥ 44 px, foco visível, `Tab`/`Shift+Tab` e `←`/`→` sem aprisionamento de foco) dos controles do painel, do carrossel e `"Configurações"` em 667 × 375 px e 390 × 844 px, ações `"Tentar novamente"` / `"Abrir no Windy"` e fallback após 15 s.
  - `e2e/telas/mapa-windy.spec.ts`: gera as capturas `mapa-windy--padrao`, `mapa-windy--vazio` e `mapa-windy--erro` nos projetos `celular` e `computador`.
- **Homologação em navegador real (CA9):** distinta da simulação determinística em JSDOM/Playwright, valida em navegador real contra `https://embed.windy.com/embed.html` o comportamento de aba oculta/minimizada real, controles nativos, toque/arrasto, marca/link, foco visível, ausência de aprisionamento de foco e modo noturno.

## Passos de produção
- Nenhuma migração ou variável obrigatória nova (`WINDY_EMBED_URL` fica vazia em produção para usar `https://embed.windy.com/embed.html`).
- Antes de habilitar em produção: homologação manual em navegador real (CA9) e confirmação do mantenedor quanto ao enquadramento nos Termos de Uso do Windy.

## Riscos e dúvidas
- **Licenciamento (escalado):** os Termos de Uso do Windy restringem widgets embutidos a *"media use"* e proíbem *"weather apps and other commercial websites"*. A conformidade de um painel pessoal não comercial com painel de clima precisa de confirmação explícita do mantenedor antes da implementação.
- **Compatibilidade do `sandbox` com `embed.windy.com`:** o widget oficial usa WebGL, scripts e links externos para a marca; se algum sub-recurso exigir permissão adicional no navegador real, a lista mínima do `sandbox` será validada na homologação manual (CA9).
- **Captura de teclado pelo `<iframe>`:** quando o foco estiver dentro do `<iframe>`, `←`/`→` são consumidos pelo mapa; setas laterais e pontos do rodapé continuam operando fora do `<iframe>`.

## Histórico
- 2026-12-02: criação.
- 2026-12-02: ajuste — registra uso anterior apenas como evidência de viabilidade técnica (não de licença), mantém decisões técnicas A1–A4 e inclui parecer conclusivo sobre o enquadramento de painel pessoal multifuncional (A5).
- 2026-12-02: ajuste — detalha integralmente na spec os requisitos A1 (segurança de origem, testes negativos e `frame-src`), A2 (ciclo de vida, `mountId`, cancelamento/descarte e `weatherLocation`), A3 (aba oculta, distinção entre simulação e navegador real, e rede ao desmontar) e A4 (`title`, foco visível, teclado, ausência de aprisionamento de foco, alvos de 44 px e CA9), preservando A5.
- 2026-12-02: aprovada.
