<!-- Relatório original fornecido pelo operador; caminhos locais e identificador de sessão substituídos. Afirmações técnicas são resultados reportados, não revalidados neste pacote. -->
# Relatório de Pesquisa Visual e UX/UI — RES-SKOPIA-002

**Data:** 2026-12-07 · **Modo:** Somente leitura (nenhuma alteração implementada)  
**Baseline Skopia:** `main` @ `888eea0b3dfa1bee29c8cfd7c095d1da143c347f` (árvore limpa)  
**Focus Dock auditado:** `blackboxinovacao-tech/smart-desk-dock-ui` @ `460dd4009172ce1a9bda1b6170573a59e1c2f02c`  
**Tech Vault pesquisado:** `ftenorioinkluziva/kb-vault` @ `b0059311bc1aa1788f11893178e160464348a282` (1.203 notas em `repositorios/`, `betterstack/`, `githubawesome/`)  
**Capturas renderizadas inspecionadas:** 15 imagens autenticadas em `diretório de capturas do operador` (8 Focus Dock + 7 Skopia)

---

## Convenção de Rigor Analítico

Para separar fato de julgamento e orientar decisões de produto com precisão, cada conclusão relevante neste relatório é classificada explicitamente como:
- **`[COMPROVADO]`**: evidência direta no código-fonte, nas capturas renderizadas ou em fonte oficial pública verificada.
- **`[AVALIAÇÃO ESTÉTICA]`**: julgamento de design fundamentado em hierarquia visual, proporção, contraste, densidade e referências de *calm technology* / instrumentos digitais.
- **`[HIPÓTESE]`**: expectativa de comportamento, legibilidade ou ganho de experiência que depende de validação com o usuário ou em dispositivo físico.
- **`[REQUER PROTOTIPAÇÃO]`**: proposta cujo veredito final (peso tipográfico, contraste de superfícies, ambientação ou densidade) deve ser validado em protótipo visual/interativo antes de SPEC definitiva.

---

## 1. Resumo Executivo e Recuperação da RES-SKOPIA-001

### O que veio da `RES-SKOPIA-001` (sessão anterior)
- **`[COMPROVADO]`** A `RES-SKOPIA-001` (executada em 2026-12-05 sobre `skopia` @ `b35f19c` e `kb-vault` @ `d70ac0b`, 1.164 notas) focou em **capacidades funcionais, resiliência e camada de dispositivo** (PWA `standalone`, `ErrorBoundary`, `Screen Wake Lock`, proteção OLED, Smart Stack contextual, evolução de F14 para Feed de Atenção por Webhooks e intenção de foco no Pomodoro).
- **`[COMPROVADO]`** Suas deliberações (`DEL-SKOPIA-001`, D01–D08) foram consolidadas no `PRD-SKOPIA-002` (`docs/prd.md`), estabelecendo o posicionamento autoral/especializado, a abertura para adoção seletiva de bibliotecas modernas de componentes e visualização de dados, e o roadmap M5–M7. Desde então, o Skopia avançou em M5 (#49 PWA, #50 `PanelErrorBoundary`, #51 runbook, #52 deploy produtivo).
- **`[COMPROVADO]`** A `RES-SKOPIA-001` **não realizou auditoria visual comparativa** contra o Focus Dock nem avaliou criticamente o Design System Cabine, tipografia, iconografia ou bibliotecas de UI/data-viz.

### Síntese da `RES-SKOPIA-002`: por que o Focus Dock ainda parece superior — e como superá-lo
1. **`[COMPROVADO]`** **A superioridade visual percebida do Focus Dock não é subjetiva: ela tem 5 causas estruturais verificadas no código e nas capturas renderizadas:**
   - **Confinamento espacial do Skopia:** quase todos os painéis do Skopia ficam presos em `max-w-2xl max-h-120` com margens laterais permanentes de `+3rem` (~96 px perdidos em 667 px) para abrigar setas `<` `>` e o link textual `"Configurações"`. O Focus Dock ocupa 100% da viewport com escala fluida `clamp()` por faixa de altura (`<=340px`, `341–390px`, `>=391px`) e um ícone discreto de engrenagem.
   - **Tipografia achatada vs. hierarquia display:** o Cabine restringe o Skopia a `Atkinson Hyperlegible` pesos `400` e `600` em tamanhos fixos (`64px`), gerando números pesados com zero cortado que remetem a terminal industrial. O Focus Dock contrasta `JetBrains Mono` peso `200` (extralight) gigante com metadados em caixa alta espaçada (`tracking-[0.28em]`) e gradações de opacidade.
   - **Ausência total de iconografia e elementos visuais de domínio:** o Skopia não tem biblioteca de ícones (0 dependências de UI em `package.json`), usando botões textuais idênticos no Spotify (`Aleatório`, `Anterior`, `Pausar`, `Próxima`, `Off`, `-`, `+`), nenhum anel de progresso no Pomodoro, nenhum badge semântico em Tarefas e nenhum marcador duplo na Agenda.
   - **Superfícies duras no escuro:** `#010101` (fundo) vs. `#070707` (cartão) torna o cartão quase invisível sobre o fundo, deixando bordas `#2e2e2e` com aspecto de *wireframe*, enquanto o Focus Dock usa escada OKLCH (`0.07` → `0.13` → `0.20`) com superfícies sutis (`bg-secondary/20`, `border-border/35`) e 3 temas escuros (`cockpit`, `blue-hour`, `warm-desk`).
   - **Estados vazios áridos:** em Tarefas (`FireShot 006`) e Agenda (`FireShot 005`), o estado sem itens do Skopia deixa 75–85% da tela em preto absoluto com uma frase solitária, enquanto o Focus Dock mantém estrutura visual coesa.
2. **`[COMPROVADO]`** **O Focus Dock também tem defeitos visuais e de UX reais revelados pelas capturas:**
   - **Colisões de layout em produção:** na captura da Agenda (`FireShot 014`), a seta `>` do mês **colide exatamente com o ícone de engrenagem**; na captura do Clima (`FireShot 013`), `"Aguardando clima"` **sobrepõe a engrenagem**.
   - **Contraste insuficiente em metadados:** na captura do Hoje (`FireShot 011`), `"Agenda 10:46 · Clima 10:46"` e `"+3 no Google Tasks"` ficam quase ilegíveis.
   - **Alvos de toque pequenos e sem modo retrato:** checkboxes de 20 px em Tarefas, botões de 24 px em Configurações e quebra de proporção em `portrait`.
   - **Tratamento de erro frágil:** erros do Spotify silenciados, Clima travado em `-- °` sem ação de retry/configuração e `ErrorBoundary` sem botão de recuperação.
3. **`[AVALIAÇÃO ESTÉTICA]`** **O caminho para superar o Focus Dock não é cloná-lo, mas combinar a excelência de engenharia, acessibilidade e resiliência que o Skopia já tem com uma evolução profunda do Design System ("Cabine v2") e componentes especializados por domínio** — elevando cada um dos 7 painéis acima do teto visual do Focus Dock.

---

## 2. Diagnóstico Comparativo: Skopia vs. Focus Dock (Código + Capturas Renderizadas)

### Matriz Resumo dos 7 Painéis e Interfaces Transversais

| Painel / Interface | Evidência de Captura | Situação Hoje | Causa Raiz Principal (`[COMPROVADO]`) | Onde o Skopia já Vence (`[COMPROVADO]`) |
| --- | --- | --- | --- | --- |
| **1. Hoje (F1)** | Skopia `004` vs. Focus Dock `011` | **Focus Dock superior** | Skopia empilha tudo numa coluna com `gap-0` (clima encostando na borda superior dos cards); Focus Dock usa grid 2 colunas full-width + `extralight` + segundos + frase contextual. | Clima visual (ícone + temp + min/max) visível de relance; suporte a `portrait:`; contraste acessível nos metadados. |
| **2. Agenda (F3)** | Skopia `005` vs. Focus Dock `014` | **Focus Dock superior** | Focus Dock traz dia heroico (`7 Dezembro`), barras de cor por evento, marcadores duplos (`•` horário / `-` dia todo) e grade elástica. *Bug real no Focus Dock: seta `>` colide com engrenagem.* | Paginação real de eventos (sem truncar em 3); botão `Hoje`; semana iniciando no domingo; ARIA `role="grid"`. |
| **3. Tarefas (F4)** | Skopia `006` vs. Focus Dock `017` | **Focus Dock superior** | Skopia `006` tem 80% de vazio negro no estado vazio, lista plana sem badges semânticos. Focus Dock `017` tem cockpit 2 colunas, KPI pendente, filtros com ícones e estado vazio ilustrado (`Sparkles`). | Alvos `>=44 px` consistentes; conclusão segura em 2 toques; tratamento granular de 6 erros da API kairo. |
| **4. Clima (F5)** | Skopia `007` vs. Focus Dock `013` | **Empate técnico (oportunidade de salto)** | Skopia `007` renderiza dados reais de forma limpa; Focus Dock `013` travou em `-- °` com `"Aguardando clima"` colidindo na engrenagem. Porém ambos são minimalistas demais (sem range térmico nem ícones ricos). | Dados reais + estados de erro/não configurado + ícone de neblina (`fog`) + `portrait:`. |
| **5. Produtividade (F7)** | Skopia `008` (sem captura individual do Focus Dock) | **Focus Dock superior (por código)** | Skopia `008` mostra número pesado `10:00` solto sem anel de progresso nem contexto de tarefas. Focus Dock traz anel SVG animado, ícones, `FocusPlanningPanel` (tarefas + agenda ao lado) e cronômetro. | `TabSuffix` (contagem visível na aba inativa), `ProductivityGlobalNotice` cross-panel e alvos `>=44 px`. |
| **6. Spotify (F8)** | Skopia `009` vs. Focus Dock `015` | **Focus Dock muito superior (maior lacuna)** | Skopia `009` parece wireframe HTML: card confinado, capa 96 px, buraco negro central, 7 botões retangulares textuais idênticos (Play sem destaque) e playlists em `<dialog>` sem capa. Focus Dock `015` é player dedicado full-bleed com capa grande, Play circular verde, slider e playlists com thumbnail inline. | Conformidade oficial de marca Spotify; tratamento robusto de OAuth/Premium/rate-limit/dispositivos; foco acessível no modal. |
| **7. Mapa Windy (F9)** | Skopia `010` vs. Focus Dock `016` | **Focus Dock superior** | Focus Dock `016` usa quase toda a tela, cabeçalho integrado com 4 camadas (`Chuva/Radar`, `Vento`, `Temperatura`, `Nuvens`) e escudo de swipe com pill flutuante `backdrop-blur`. Skopia `010` perde ~96 px laterais nas setas e só tem links soltos no topo. | Desmonta iframe fora de foco/noturno/aba oculta (economia real de RAM/bateria); timeout de 15 s com retry; `sandbox`. |
| **8. Carrossel / Chrome (F2)** | Todas (`004`–`010` vs. `011`–`017`) | **Focus Dock superior em imersão** | Setas `<` `>` permanentes, pontos grandes (`10 px`) e texto `"Configurações"` no Skopia geram ruído e roubam largura. Focus Dock usa `scroll-snap` nativo sem setas e ícone de engrenagem discreto. | `inert` nos painéis ocultos, `motion-reduce`, hit area `44 px` nos pontos e `PanelErrorBoundary` recuperável. |
| **9. Modo Noturno (F6)** | Apenas código (sem capturas) | **Focus Dock superior (por código)** | Focus Dock oferece relógio monumental `extralight`, *pixel shift* anti-burn-in a cada 5 min e toque de brilho (55% vs. 85%). | Exibe ícone climático + horário de atualização + acesso direto a Configurações. |
| **10. Configurações (F12)** | Apenas código (sem capturas) | **Focus Dock superior em UX/visual (por código)** | Focus Dock usa drawer lateral com `backdrop-blur`, mini-previews visuais dos 4 temas, salvamento imediato e log de sinais. Skopia usa página `/settings` com radios/checkboxes nativos e botão `Salvar` no fim. | Alvos `>=44 px` em tudo (Focus Dock tem botões de 24 px); validação explícita no servidor. |
| **11. Login (F10) e Status/Erros (F11)** | Apenas código (sem capturas) | **Skopia superior** | Skopia tem SSR sem flash, `SourceStatus` unificado com 6 estados claros e `PanelErrorBoundary` com botão `Tentar novamente`. | Superioridade consolidada em arquitetura, acessibilidade e previsibilidade. |

> **Nota transparente sobre cobertura de capturas:** das 15 capturas fornecidas, 7 cobrem todos os 7 painéis do Skopia (`004`–`010`) e 8 cobrem o carrossel completo e os painéis Hoje, Voz, Clima, Agenda, Spotify, Windy e Tarefas do Focus Dock (`003`, `011`–`017`). **Produtividade (Focus Dock), Modo Noturno e Configurações** não tiveram capturas individuais; a comparação desses três itens apoia-se em código-fonte (`[COMPROVADO]` em código) e na captura do Skopia `008`.

---

## 3. Avaliação Crítica do Design System Cabine

Com liberdade para questionar todos os pilares de `docs/design.md` e `src/app/globals.css`, propomos distinguir **o que é identidade inegociável** (preservar) do **que está travando a qualidade visual** (evoluir para um **Cabine v2**):

### O que preservar (alma do Skopia)
- Filosofia *glanceable, not engaging* e tecnologia calma (zero ruído promocional, zero animação chamativa em repouso).
- Alvos de toque `>= 44 px` e acessibilidade WCAG (contraste mínimo 4,5:1 em textos e anel de foco claro).
- Um único acento de estado ativo por tela (`--accent`), preservando o vermelho (`--destructive`) para erro/urgência crítica.

### O que questionar e evoluir (`Cabine v2`)

| Pilar do Cabine Atual | Diagnóstico Crítico | Direção de Evolução (`Cabine v2`) | Classificação |
| --- | --- | --- | --- |
| **Paleta e Superfícies** (`#010101` / `#070707` / `#161616` / `#2e2e2e`) | Em tela LCD (iPhone 8) e monitores, a distância entre `#010101` e `#070707` é quase nula; o cartão "some" e só a borda `#2e2e2e` aparece, gerando estética de *wireframe* duro (visível em `004` e `009`). | Migrar tokens para **OKLCH** com degraus perceptuais reais: fundo profundo (`oklch(0.08 0 0)`), superfície de cartão (`oklch(0.135 0 0)`), controle (`oklch(0.195 0 0)`), borda translúcida sutil (`oklch(1 0 0 / 0.09)` a `0.14`) e borda de foco/destaque. Introduzir **3 atmosferas escuras autorais** (ex.: *Obsidiana/Cabine*, *Noite Azul* e *Mesa Quente*, além do *Papel Claro*), preservando contraste ≥ 4,5:1 em metadados (corrigindo a falha do Focus Dock). | `[COMPROVADO]` + `[REQUER PROTOTIPAÇÃO]` |
| **Tipografia** (`Atkinson Hyperlegible Next/Mono` só pesos 400 e 600) | Excelente para baixa visão, mas com apenas 2 pesos (`400`/`600`) e o zero cortado pesado em 64 px (`004`, `007`, `008`), ela achata a hierarquia e dá ar de formulário/balança industrial em vez de instrumento de precisão. | **Alternativa A (mais moderna e autoral):** testar **`joshpuckett/allo`** (fonte variável open-source OFL-1.1 encontrada no Tech Vault, com eixo óptico, `tabular-nums` e desambiguação de caracteres como a Atkinson, porém com estética contemporânea e pesos leves/médios) ou **`Geist` / `Geist Mono`** (ou `IBM Plex Sans` + `JetBrains Mono` pesos `200`/`300`/`500`/`600`). **Alternativa B (conservadora):** manter `Atkinson Next` no corpo/rótulos (acessibilidade) e usar uma mono geométrica com peso `200–300` (`JetBrains Mono` ou `Geist Mono`) exclusivamente no **Display** (relógio, temperatura, timer). | `[AVALIAÇÃO ESTÉTICA]` + `[REQUER PROTOTIPAÇÃO]` |
| **Escala e Responsividade** (`max-w-2xl`, `64px` fixos, margens `+3rem`) | Penaliza tanto o iPhone 8 (`667×375` espremido pelas margens das setas) quanto tablets e monitores (ilha pequena cercada de preto). | Adotar **escala fluida com `clamp()` + CSS Container Queries (`@container`)** (referência `vojtaholik/good-css` e `GoogleChrome/modern-web-guidance`), ocupando ~94–100% da viewport útil com padding fluido por faixa de altura/largura — funcionando com perfeição em `667×375`, celulares modernos (`844×390`, `932×430`), retrato, iPads de mesa e monitores secundários. | `[COMPROVADO]` |
| **Iconografia** (0 bibliotecas, texto puro e 3 SVGs inline) | Botões textuais no Spotify (`009`), ausência de ícones nos filtros de Tarefas (`006`), Produtividade (`008`) e Agenda (`005`) deixam a UI árida e lenta de escanear de relance. | Adotar **`@phosphor-icons/react`** (MIT, 6 pesos: `Regular` para inativo e `Fill`/`Duotone` para estado ativo — mais autoral e sofisticado que o `lucide-react` ubíquo de templates de IA) + **`@meteocons/svg` (Bas Milius)** na variante *Fill* ou *Line* estática exclusivamente para o domínio meteorológico. | `[AVALIAÇÃO ESTÉTICA]` + `[COMPROVADO]` |
| **Movimento** ("nada se mexe sozinho", zero transições em vários painéis) | A rigidez absoluta elimina micro-feedbacks que dão sensação de instrumento físico polido (ex.: barra do Spotify congelada entre polls, números saltando secamente). | Evoluir para **Calm Motion** (sempre respeitando `prefers-reduced-motion` e desligado em modo noturno): (1) `active:scale-[0.96]` tátil em controles; (2) rolagem numérica sutil com **`@number-flow/react`** em relógio, timer e temperatura; (3) interpolação suave de progresso (Spotify 1 s, arco Pomodoro); (4) transições de opacidade/transform curtas (150–250 ms) apenas em resposta a ação ou mudança real de estado. | `[AVALIAÇÃO ESTÉTICA]` + `[HIPÓTESE]` |
| **Semântica de Cor** ("um sinal só", sem tons intermediários) | Sem tons semânticos sutis, atrasos em Tarefas (`006`) e eventos iminentes em Hoje (`004`) não saltam aos olhos de relance. | Manter `--accent` único para estado ativo, mas permitir **superfícies semânticas de baixíssima opacidade** (`bg-accent/10 border-accent/40` para iminência/foco; `bg-destructive/12 border-destructive/35` para tarefa atrasada/erro) e **paleta térmica/categórica contida** (somente dentro de visualizações de domínio: barra térmica do Clima e indicadores de categoria da Agenda). | `[AVALIAÇÃO ESTÉTICA]` |
| **Arquitetura de Componentes** (tudo artesanal vs. bloat de 45 componentes shadcn no Focus Dock) | O Skopia sofre de sub-abstração visual (sem slider, sem drawer, sem popover, sem gráfico), enquanto o Focus Dock sofreu de excesso (45 arquivos shadcn/Radix, vários sem uso). | Adotar **camada enxuta e curada**: **`@base-ui/react`** (MIT, dos criadores de Radix/Floating UI/MUI, nativo para React 19 + Tailwind CSS v4) apenas para os primitivos realmente usados (Dialog/Drawer, Slider, Popover, Tabs, Switch) + componentes especializados de domínio + governança automatizada de tokens com **`shadcn-ui/lint`** ou **`jakubkrehel/outtrue`** no `make lint`. | `[COMPROVADO]` |

---

## 4. Achados do Tech Vault (`b005931`) e Referências Contemporâneas Verificadas

Todos os itens abaixo foram verificados nas fontes originais públicas em `2026-12-07` (compatibilidade com **React 19.3 / Next.js 16.4 / Tailwind CSS 4.3**, licença e maturidade).

### 4.1 Achados do Tech Vault (`kb-vault` @ `b005931`)

| Projeto / Nota | Evidência no Tech Vault | Fonte Original Verificada (`2026-12-07`) | Aplicação no Skopia e Ressalvas |
| --- | --- | --- | --- |
| **TanStack Charts** | `betterstack/TanStack Did It Again... They Fixed Charts.md:1-138` (nota cita v0, 36–43 KB, `currentColor`, gauge, campo de vento, leitura na base sem tooltip) | `tanstack.com/charts` — evoluiu para **v1.x estável** (`@tanstack/charts`), **MIT**, React SVG/Canvas, tree-shakable (~43–50 KB gzipped) | `[COMPROVADO]` **Clima** (curva horária de temperatura/chuva, vento) e **Produtividade** (histórico/medidor compacto). Visual nativo em `currentColor` casa com o Cabine. |
| **Allo Typeface** (`joshpuckett/allo`) | `repositorios/joshpuckett__allo.md:1-52` (OFL-1.1, 677★, fonte variável UI com eixo óptico, `tabular-nums` e glifos alternativos) | `github.com/joshpuckett/allo` — **★1.914**, **OFL-1.1**, ativo (`2026-12-06`) | `[COMPROVADO]` + `[REQUER PROTOTIPAÇÃO]` **Cabine v2**: candidata fortíssima para suceder ou parear com Atkinson (mantém desambiguação de caracteres, mas com eixo óptico e estética contemporânea). |
| **Arc Library** (`kuratlielia/uiarc`) | `repositorios/kuratlielia__arc-library.md:1-61` (MIT, 293★, 100 componentes React/Tailwind com *calm motion* e `prefers-reduced-motion`) | `github.com/kuratlielia/uiarc` (renomeado) — **★1.455**, **MIT**, ativo (`2026-11-01`) | `[COMPROVADO]` **Cabine v2 / Produtividade / Configurações**: referência copiável de micro-interações calmas e físicas compatíveis com Tailwind. |
| **IslandCN** (`opencoredev/islandcn`) | `repositorios/opencoredev__islandcn.md:1-59` (MIT, 784★, Dynamic Island compacto/expandido para timers e música) | `github.com/opencoredev/islandcn` — **★889**, **MIT**, ativo (`2026-11-24`) | `[COMPROVADO]` + `[REQUER PROTOTIPAÇÃO]` **Carrossel / Produtividade / Spotify**: substitui o banner estático `ProductivityGlobalNotice` por uma pílula/ilha minimalista discreta no topo para Pomodoro ou música ativa em outro painel. |
| **Ding** (`YusufCeng1z/ding`) | `repositorios/YusufCeng1z__ding.md:1-76` (MIT, 211★, toast único com *morph* em lugar fixo, zero dependências) | `github.com/YusufCeng1z/ding` — **★908**, **MIT**, ativo (`2026-12-06`) | `[COMPROVADO]` **Avisos globais / Tarefas / Configurações**: ideal para `667×375` — um único slot que se transforma sem jamais empilhar toasts sobre o painel. |
| **AudioCN UI** (`audiocn/ui`) | `repositorios/audiocn__ui.md:1-54` (193★, faders, waveforms, knobs e controles de áudio estilo shadcn) | `github.com/audiocn/ui` — **★323**, **licença `NOASSERTION`**, ativo (`2026-11-02`) | `[COMPROVADO]` **Spotify**: excelente referência visual de fader/scrubber tátil de áudio; **ressalva legal:** licença não declarada (`NOASSERTION`) — usar apenas como inspiração visual/estrutural, sem copiar código. |
| **Good CSS** (`vojtaholik/good-css`) | `repositorios/vojtaholik__good-css.md:1-61` (MIT, 307★, `clamp()`, tokens claro/escuro e layouts fluidos sem excesso de breakpoints) | `github.com/vojtaholik/good-css` — **★415**, **MIT**, ativo (`2026-11-05`) | `[COMPROVADO]` **Cabine v2**: base técnica para substituir `max-w-2xl` fixo por escala fluida multi-dispositivo. |
| **Modern Web Guidance** (`GoogleChrome/modern-web-guidance`) | `repositorios/GoogleChrome__modern-web-guidance.md:1-55` e `betterstack/Google Just Fixed AI-Written Frontend Code...md:1-101` | Apache-2.0, 4.790★, *baseline-aware* (*container queries*, *view transitions*, ARIA limpo) | `[COMPROVADO]` **Cabine v2 / Carrossel**: adoção segura de `@container` e `View Transitions` com fallback instantâneo no Safari/iOS. |
| **ZTD Charts** (`Junhan2/ztd-charts`) | `repositorios/Junhan2__ztd-charts.md:1-62` (MIT, 294★, gráficos SVG com teclado e data table embutida) | `github.com/Junhan2/ztd-charts` — **★449**, **MIT**, ativo (`2026-11-19`), 47 gráficos pure SVG, zero deps | `[COMPROVADO]` **Clima / Produtividade**: alternativa ainda mais leve (zero dependências runtime) se precisarmos apenas de 1–2 micro-gráficos SVG acessíveis. |
| **Calender App Design** (`kargulstudio/calender-app-design`) | `repositorios/kargulstudio__calender-app-design.md:1-60` (MIT, 819★, protótipo Next.js/TS de calendário limpo) | `github.com/kargulstudio/calender-app-design` — **★874**, **MIT**, ativo (`2026-10-26`) | `[COMPROVADO]` **Agenda**: referência em Next.js/TS para proporções de blocos de tempo e linha de hora atual. |
| **shadcn-ui/lint** e **outtrue** | `repositorios/shadcn-ui__lint.md:1-58`, `repositorios/jakubkrehel__outtrue.md:1-52` | `shadcn-ui/lint` **★3.830** MIT; `jakubkrehel/outtrue` **★146** MIT | `[COMPROVADO]` **Governança do Cabine v2**: garante no `make lint` que nenhum componente futuro volte a usar valores soltos ou fora da escala. |
| **Free My TV** (`simbasjungles/free-my-tv`) | `repositorios/simbasjungles__free-my-tv.md:45-67` (alternância automática claro/escuro pelo pôr do sol da cidade) | Referência conceitual | `[COMPROVADO]` **Modo Noturno / Tema**: alternar claro↔escuro automaticamente pelo nascer/pôr do sol usando as coordenadas já configuradas do Clima. |
| **Vercel UI SDK** (`vercel-labs/ui`) | `repositorios/vercel-labs__ui.md:1-78` e `betterstack/Shadcn Just Rebuilt UI...md:1-166` | `github.com/vercel-labs/ui` — **★8.722**, **Apache-2.0**, ativo (`2026-12-07`) | `[COMPROVADO]` **Acompanhar (não adotar ainda)**: excelente arquitetura headless, mas ainda em beta inicial; preferir **`Base UI`** hoje. |

### 4.2 Referências Contemporâneas Complementares (fora do recorte do Vault, verificadas na fonte oficial)

| Solução / Referência | Fonte Oficial Verificada (`2026-12-07`) | Por que Eleva o Skopia Acima do Focus Dock |
| --- | --- | --- |
| **Base UI** (`@base-ui/react`) | `github.com/mui/base-ui` — **★11.586**, **MIT**, ativo (`2026-12-07`), dos criadores de Radix/Floating UI/MUI | `[COMPROVADO]` Primitivos headless de nova geração, nativos para **React 19 + Tailwind CSS v4** (enquanto o Radix usado no Focus Dock desacelerou). Entrega Slider, Dialog/Drawer, Popover e Tabs acessíveis com total controle estético do Cabine. |
| **NumberFlow** (`@number-flow/react`) | `github.com/barvian/number-flow` — **★7.868**, **MIT**, sem dependências, compatível com React 19 + Tailwind v4, respeita `prefers-reduced-motion` | `[COMPROVADO]` Transição numérica estilo odômetro da Apple para relógio, contagem regressiva e temperatura — dá sensação imediata de hardware dedicado que o Focus Dock não possui. |
| **Phosphor Icons** (`@phosphor-icons/react`) | `github.com/phosphor-icons/react` — **★1.814**, **MIT**, tree-shakable, 6 pesos (`Thin` a `Fill`/`Duotone`) | `[COMPROVADO]` + `[AVALIAÇÃO ESTÉTICA]` Permite diferenciar estado inativo (`Regular`) de ativo (`Fill`/`Duotone`) com coerência geométrica superior ao `lucide-react` genérico. |
| **Meteocons** (`basmilius/meteocons`) | `github.com/basmilius/meteocons` — **★1.705**, **MIT**, variantes *Fill*, *Flat*, *Line*, *Monochrome* (estático e animado) | `[COMPROVADO]` + `[AVALIAÇÃO ESTÉTICA]` Eleva instantaneamente o painel Clima e o resumo do Hoje muito acima dos ícones outline monocromáticos do Focus Dock e do Skopia atual (usar variante **estática** *Fill* ou *Flat* para preservar calma e performance no iPhone 8). |
| **Referências de Produto** (Apple StandBy, Apple Weather, Braun/Dieter Rams, Teenage Engineering, Linear, Cron/Notion Calendar) | Princípios públicos documentados | `[AVALIAÇÃO ESTÉTICA]` Inspiram: barras de amplitude térmica relativa (Apple Weather), tipografia como interface + números tabulares rígidos (StandBy / Braun), micro-acento tático (Teenage Engineering) e superfícies translúcidas de baixíssimo ruído (Linear). |

---

## 5. Propostas Autorais para Superar o Focus Dock (Painel a Painel)

> **Diretriz cumprida:** nenhuma proposta abaixo adiciona funcionalidades fora do escopo atual nem transforma o Skopia em montador de widgets. Todas elevam a qualidade visual, composicional e ergonômica dos **7 painéis existentes** e das **interfaces transversais**, adaptando-se de `667 × 375 px` (referência principal) a celulares maiores, retrato, tablets e monitores.

### 5.1 Painel Hoje (F1) — *De coluna apertada para instrumento-chefe de mesa*
- **Diagnóstico (`[COMPROVADO]` em `004` vs. `011`):** o empilhamento vertical com `gap-0` cola o clima nos cards e desperdiça 40% da largura; a tipografia pesada `Atkinson 600` compete visualmente com os cards.
- **Como superar o Focus Dock (`[AVALIAÇÃO ESTÉTICA]` + `[REQUER PROTOTIPAÇÃO]`):**
  1. Adotar **grade assimétrica 2 colunas em paisagem** (`~58% / 42%`, empilhando automaticamente em `portrait:` e expandindo proporcionalmente em tablets/monitores via `@container` + `clamp()`).
  2. **Coluna esquerda (Tempo + Ambiente):** relógio heroico em peso leve (`200–300`) com **`NumberFlow`** na virada dos minutos + segundos discretos opcionais; data em caixa alta espaçada; **pílula integrada de clima visual** (ícone `Meteocons` + temperatura atual + `↓ min / ↑ max` — *superior ao Focus Dock, que omite o clima visual no Hoje*); chips limpos de fusos secundários; e **1 linha contextual calma** derivada dos dados já carregados (ex.: *"Livre por 2h15 até Reunião · 27° chuva leve"*).
  3. **Coluna direita (Ação de Relance):** dois cartões em superfície OKLCH elevada (`Próximo compromisso` e `Tarefas do dia`) com ícones `Phosphor` sutis, **realce calmo de iminência** (`bg-accent/10 border-accent/40` quando faltar `<= 15 min`), contagem regressiva discreta (`em 12 min`) e metadados com contraste >= 4,5:1 (superando a legibilidade deficiente do Focus Dock).

### 5.2 Painel Spotify (F8) — *O maior salto visual do produto*
- **Diagnóstico (`[COMPROVADO]` em `009` vs. `015`):** maior abismo de toda a auditoria; no Skopia atual parece um formulário HTML confinado.
- **Como superar o Focus Dock (`[AVALIAÇÃO ESTÉTICA]` + `[REQUER PROTOTIPAÇÃO]`):**
  1. **Remover o card confinado** e adotar composição **full-bleed em 2 áreas**: capa do álbum protagonista à esquerda (com proporção fluida `clamp(10rem, 48vh, 18rem)` e sombra suave opcional apenas na capa) + controles e metadados à direita.
  2. **Ambientação sutil pela cor da capa (`[HIPÓTESE]` + `[REQUER PROTOTIPAÇÃO]`):** extrair a cor dominante da capa (ex.: `fast-average-color` ou canvas leve no cliente) e aplicar um **gradiente radial de baixíssima intensidade (8–14% de opacidade sobre o fundo escuro)** atrás do painel — efeito digno de Apple Music/StandBy que o Focus Dock **não tem**, mantendo contraste WCAG rigoroso nos textos e respeitando a identidade verde Spotify apenas no estado ativo/marca.
  3. **Controles icônicos circulares (`Phosphor` `Fill`/`Regular`)** com **botão Play/Pause circular protagonista** (mínimo 52–56 px, `active:scale-[0.96]`), mantendo alvos `>= 44 px` nos demais controles (Shuffle, Anterior, Próxima, Repetir).
  4. **Progresso vivo (interpolação local a cada 1 s)** em barra fina clicável/arrastável (`Base UI Slider` com thumb aparecendo apenas em interação) + **fader de volume tátil** (`Base UI Slider`, preservando fallback `-/+` para iOS quando o volume remoto não é suportado).
  5. **Faixa horizontal inferior inline de Playlists com miniaturas de capa** (tocáveis em 1 toque) + **chips compactos de Dispositivos** com ícone por tipo (`Smartphone`, `Speaker`, `Desktop`), mantendo o modal completo apenas como fallback para listas longas e preservando 100% do excelente tratamento de erros/OAuth/marca que o Skopia já possui.

### 5.3 Painel Clima (F5) — *Ultrapassar ambos os produtos com visualização meteorológica real*
- **Diagnóstico (`[COMPROVADO]` em `007` vs. `013`):** o Skopia já funciona melhor que o Focus Dock em dados/estados, mas ambos exibem apenas números e ícones monocromáticos planos — cinco nuvens idênticas lado a lado no Skopia `007` não comunicam variação térmica nem intensidade.
- **Como superar o Focus Dock (`[AVALIAÇÃO ESTÉTICA]` + `[REQUER PROTOTIPAÇÃO]`):**
  1. **Iconografia meteorológica dedicada (`@meteocons/svg` static *Fill* ou *Flat*):** leitura imediata e diferenciada de sol, chuva leve, tempestade, nublado e neblina.
  2. **Barras horizontais de amplitude térmica relativa (padrão Apple Weather):** na área de 5 dias, substituir a coluna puramente textual por linhas compactas `[Dia] [Ícone] [Mín] [━━━ Barra relativa ao range dos 5 dias ━━━] [Máx]`, com gradiente térmico contido (azul frio → âmbar morno → laranja quente) e marcador da temperatura atual no dia de hoje. Permite ler a tendência da semana em menos de 1 segundo!
  3. **Destaque da condição atual à esquerda:** temperatura em display leve com **`NumberFlow`**, condição por extenso clara e (quando o Open-Meteo já trouxer ou em telas maiores) **micro-curva horária ou probabilidade de chuva** usando **`TanStack Charts`** ou **`ztd-charts`** em `currentColor`.
  4. Preservar o tratamento exemplar de estados do Skopia (não configurado, erro com retry, `SourceStatus` discreto no rodapé sem jamais colidir com a engrenagem).

### 5.4 Painel Produtividade (F7) — *Instrumento de foco com anel de progresso e contexto*
- **Diagnóstico (`[COMPROVADO]` em `008` e código):** o Skopia tem arquitetura superior (`TabSuffix`, `ProductivityGlobalNotice`, sincronização de servidor), mas visualmente é apenas um número pesado solto no vazio.
- **Como superar o Focus Dock (`[AVALIAÇÃO ESTÉTICA]` + `[REQUER PROTOTIPAÇÃO]`):**
  1. **Anel/arco circular SVG de precisão** em torno do tempo (com marcas discretas de progresso e `stroke-dashoffset` suave, desligado em `prefers-reduced-motion`), combinado com **`NumberFlow`** no contador `MM:SS` em peso leve/médio.
  2. **Abas segmentadas elegantes (`Base UI Tabs`)** mantendo o diferencial do Skopia de exibir o tempo restante da aba inativa (`Timer · 04:12`), agora com ícones `Phosphor` sutis (`Timer`, `Hourglass`).
  3. **Coluna contextual de foco (em paisagem/telas maiores):** aproveitar a largura disponível para exibir, de forma calma e opcional, o **próximo compromisso** e as **tarefas pendentes do dia do kairo** (inspirado no `FocusPlanningPanel` do Focus Dock, mas com alvos `>= 44 px` e sem poluir o timer).
  4. **Conclusão calma e inconfundível:** anel em `--accent` (ou pulso lento e suave opcional respeitando `reduced-motion`) + evolução do `ProductivityGlobalNotice` para uma **ilha compacta no topo (`islandcn` / `ding` morph)** quando o usuário estiver em outro painel.

### 5.5 Painel Agenda (F3) — *Hierarquia editorial sem colisões*
- **Diagnóstico (`[COMPROVADO]` em `005` vs. `014`):** o Focus Dock tem layout muito mais expressivo, mas sofre de colisão física entre `>` e engrenagem, falta de botão `Hoje` e truncamento em 3 eventos.
- **Como superar o Focus Dock (`[AVALIAÇÃO ESTÉTICA]` + `[REQUER PROTOTIPAÇÃO]`):**
  1. **Inverter e equilibrar a composição em paisagem:** **Esquerda (~38%)** com número heroico do dia selecionado (`7` em display leve + `SEGUNDA · DEZEMBRO`), card destacado do próximo evento (com contagem relativa `em 20 min` quando hoje) e lista de eventos do dia com **barra lateral colorida** (`2.5 px`) separando *Dia todo* e *Horários* — mantendo a **paginação real** do Skopia quando houver mais de 3–4 itens.
  2. **Direita (~62%):** grade mensal elástica ocupando a altura disponível com células confortáveis (`>= 40–44 px`), semana começando no domingo (`D S T Q Q S S`), **dia selecionado em alto contraste limpo** (`bg-foreground text-background rounded-xl`), dia atual em `--accent`, **marcadores duplos** (ponto para evento com horário, traço horizontal para dia todo) e botão `Hoje` integrado ao cabeçalho do mês com **zona segura reservada** para nunca colidir com o ícone de Configurações.
  3. **Estado vazio elegante:** quando o dia não tiver eventos, exibir um estado calmo e estruturado (ex.: ícone sutil + *"Dia livre"* + resumo do próximo dia com compromisso no mês), eliminando o buraco preto da captura `005`.

### 5.6 Painel Tarefas (F4) — *Cockpit de clareza com ergonomia de 44 px*
- **Diagnóstico (`[COMPROVADO]` em `006` vs. `017`):** o estado vazio do Skopia parece tela quebrada e a lista plana sem semântica dificulta distinguir atrasos de relance.
- **Como superar o Focus Dock (`[AVALIAÇÃO ESTÉTICA]` + `[REQUER PROTOTIPAÇÃO]`):**
  1. **Layout 2 colunas em paisagem (empilhando em retrato):** **Esquerda (~32%)** com painel de resumo contendo **KPI de pendências** em mono tabular (`4 pendentes`) + **navegação vertical de filtros com ícones `Phosphor`** (`Hoje & Atrasadas`, `Próximas`, `Sem data`, `Concluídas`) e contadores alinhados à direita, mantendo altura `>= 44 px` em cada filtro.
  2. **Direita (~68%):** cards individuais sutis em superfície OKLCH elevada, **badges semânticos de prazo** (atrasada em `--destructive/15`, hoje em `--accent/15`), **Popover acessível (`Base UI Popover`)** ao tocar no título para ler títulos longos/notas, e **estado vazio ilustrado e sereno** (ícone `Phosphor Duotone` + mensagem clara + atalho `Nova tarefa no kairo`).
  3. **Preservar os pontos fortes do Skopia:** conclusão em 2 toques (ou botão tátil `>= 44 px` com confirmação visual imediata) e mensagens granulares de erro da API kairo.

### 5.7 Painel Mapa Windy (F9) — *Radar integrado com proteção de swipe*
- **Diagnóstico (`[COMPROVADO]` em `010` vs. `016`):** o Skopia desperdiça ~96 px laterais nas setas e não oferece troca de camadas nem escudo de toque contra sequestro de swipe.
- **Como superar o Focus Dock (`[AVALIAÇÃO ESTÉTICA]`):**
  1. **Cabeçalho compacto integrado** com ícone de bússola/radar, nome da cidade e **seletor segmentado de 4 camadas** (`Radar/Chuva`, `Vento`, `Temperatura`, `Nuvens`) + ação discreta de abrir no Windy / recarregar.
  2. **Mapa quase full-bleed** com **escudo de swipe no modo passivo** (`pointer-events-none` + `touch-pan-x` + pílula flutuante discreta `backdrop-blur-md`: *"Toque para explorar o mapa"*), alternando para modo interativo com botão flutuante *"Voltar ao carrossel"* (e `Esc` no teclado).
  3. **Manter a superioridade técnica do Skopia:** desmontar o iframe quando fora de foco, em modo noturno ou aba oculta, mantendo o timeout de 15 s e o `sandbox`.

### 5.8 Interfaces Transversais (Carrossel, Modo Noturno, Configurações e Status)
- **Carrossel e Chrome (F2) (`[COMPROVADO]` + `[AVALIAÇÃO ESTÉTICA]`):**
  - **Remover as setas `<` `>` permanentes em dispositivos touch**, liberando ~96 px horizontais em `667 × 375 px`; exibir setas discretas apenas em `@media (hover: hover) and (pointer: fine)` (desktop/mouse) ou no hover das bordas.
  - **Substituir o texto `"Configurações"`** por um **ícone de engrenagem `Phosphor`** com alvo `44×44 px` posicionado em uma **zona de segurança padronizada no shell** (garantindo matematicamente que nenhum cabeçalho de painel jamais colida com ele, ao contrário do Focus Dock).
  - **Refinar os indicadores de página:** visual delicado de `6 px` (pílula alongada de `16 × 6 px` no painel ativo em `--accent` ou `--foreground`, `6 × 6 px` nos inativos), mantendo a área clicável de `44 px` invisível ao redor.
  - Avaliar física de **`scroll-snap` nativo** no touch (mantendo `inert`, setas de teclado e `PanelErrorBoundary` recuperável).
- **Modo Noturno (F6) (`[AVALIAÇÃO ESTÉTICA]` + `[HIPÓTESE]`):**
  - Relógio monumental em peso leve (`extralight`), **deslocamento anti-burn-in** discreto (2–4 px a cada 5 min), **ajuste de luminância em 1 toque** (alternando entre dois níveis baixos de opacidade) e opção futura de **ativação automática pelo pôr do sol** (inspirada em `simbasjungles/free-my-tv`).
- **Configurações (F12) (`[AVALIAÇÃO ESTÉTICA]` + `[REQUER PROTOTIPAÇÃO]`):**
  - Evoluir `/settings` para um **drawer lateral (`Base UI Dialog/Sheet`)** com `backdrop-blur` sutil sobre o carrossel (mantendo `/settings` acessível por URL direta se desejado), **mini-previews visuais** das atmosferas de tema, swatches táteis `>= 44 px` para cores de ação, botões com ícones `Phosphor` (`>= 44 px`, corrigindo os 24 px do Focus Dock) e feedback via toast único (`ding` / status limpo).
- **Status de Atualização (F11):**
  - Manter a arquitetura impecável do `<SourceStatus />`, mas **reduzir sua presença visual no estado saudável** (`Atualizado agora` pode ser ultra-discreto ou oculto até ficar `Desatualizado`/`Carregando`/`Erro`, reduzindo ruído repetitivo visível em `004`, `005`, `006`, `008`, `009`).

---

## 6. O Que NÃO Adotar (Proteção da Identidade do Skopia)

- **Montador livre de widgets / drag-and-drop de grade** (`ersinkoc/phonebox`, dashboards genéricos): descaracteriza o Skopia como produto autoral e especializado.
- **Liquid Glass com luz animada contínua** (`flatwhiteflow/flatwhite-ha`): distração constante, consumo de GPU no iPhone 8 e perda de contraste ao sol.
- **Bloat de biblioteca UI** (instalar 45 componentes shadcn/Radix como o Focus Dock): manter apenas os 5–6 primitivos `Base UI` realmente necessários.
- **Tipografia ultra-fina de baixo contraste em metadados** (falha real do Focus Dock em `011`): elegância nunca pode sacrificar legibilidade a um braço de distância.
- **Bibliotecas pesadas de gráficos** (`Recharts` ~153–168 KB, `Nivo`, `ECharts` completo) ou **sem licença clara** (`audiocn/ui` tem `NOASSERTION` — usar apenas como inspiração, nunca copiar código).

---

## 7. Roteiro Sugerido de Evolução (Sem Implementação Nesta Etapa)

Para superar o Focus Dock de forma disciplinada dentro do fluxo da Fábrica Next (sem reescrever tudo de uma vez):

1. **Fase 1 — Fundações Visuais e Prototipação (`Cabine v2` + Chrome do Carrossel)** *(maior alavanca global — melhora todos os 7 painéis de uma só vez)*:
   - Prototipar e aprovar em dispositivo físico (`[REQUER PROTOTIPAÇÃO]`): nova escada OKLCH + atmosferas escuras, escolha tipográfica (`Allo` vs. `Atkinson + JetBrains/Geist Mono`), escala fluida `clamp()` + `@container`, introdução de `@phosphor-icons/react` + `@base-ui/react` + `@number-flow/react`, e novo chrome do carrossel (sem setas fixas em touch, ícone de engrenagem em zona segura, pontos refinados).
2. **Fase 2 — Os 2 Painéis de Maior Impacto Diário (`Spotify` e `Hoje`)**:
   - **Spotify:** redesign full-bleed com capa protagonista, ambientação sutil pela cor da capa, controles circulares, progresso vivo, slider e playlists inline com capa.
   - **Hoje:** redesign 2 colunas fluido com relógio `NumberFlow`, clima visual `Meteocons`, frase contextual e cards com realce de iminência.
3. **Fase 3 — Especialização de Domínio (`Clima` e `Produtividade`)**:
   - **Clima:** `Meteocons` + barras horizontais de amplitude térmica relativa (Apple Weather) + micro-curva opcional (`TanStack Charts` ou `ztd-charts`).
   - **Produtividade:** anel circular SVG + `NumberFlow` + painel contextual de foco + evolução do aviso global para ilha/toast discreto (`islandcn`/`ding`).
4. **Fase 4 — Acabamento dos Demais Painéis e Transversais (`Agenda`, `Tarefas`, `Mapa Windy`, `Configurações`, `Modo Noturno`)**:
   - **Agenda:** dia heroico à esquerda + grade elástica à direita com marcadores duplos e barras de cor, preservando paginação e botão `Hoje`.
   - **Tarefas:** cockpit 2 colunas com KPI, filtros com ícones, badges semânticos, popover de detalhes e estado vazio ilustrado.
   - **Mapa Windy:** cabeçalho com 4 camadas + escudo de swipe com pill flutuante, preservando desmontagem segura.
   - **Configurações e Modo Noturno:** drawer com previews de tema e modo noturno com pixel shift + ajuste de luminância em 1 toque.

---

## 8. Métricas, Rastreabilidade e Verificação Final

| Item | Registro Verificado |
| --- | --- |
| **Tech Vault pesquisado** | `ftenorioinkluziva/kb-vault` @ `b0059311bc1aa1788f11893178e160464348a282` (`2026-12-07 08:11:05 -0300`), 1.203 notas (`repositorios/`: 1.054, `betterstack/`: 116, `githubawesome/`: 33) |
| **Cobertura da busca no Tech Vault** | 4 blocos bilíngues (PT/EN) + 2 refinamentos; **483 arquivos deduplicados** recuperados; **26 notas lidas integralmente** (23 `repositorios/` + 3 `betterstack/`); **27 notas inspecionadas parcialmente** |
| **Fontes originais públicas verificadas** | **15 repositórios/documentações oficiais** (`mui/base-ui`, `vercel-labs/ui`, `barvian/number-flow`, `shadcn-ui/lint`, `joshpuckett/allo`, `phosphor-icons/react`, `basmilius/meteocons`, `kuratlielia/uiarc`, `YusufCeng1z/ding`, `opencoredev/islandcn`, `kargulstudio/calender-app-design`, `Junhan2/ztd-charts`, `vojtaholik/good-css`, `audiocn/ui`, `tanstack.com/charts`) |
| **Focus Dock auditado** | `blackboxinovacao-tech/smart-desk-dock-ui` @ `460dd4009172ce1a9bda1b6170573a59e1c2f02c` (`DESIGN.md`, `app/globals.css`, `package.json`, todos os 7 painéis + transversais) |
| **Capturas renderizadas analisadas** | 15 capturas em `diretório de capturas do operador` (8 Focus Dock + 7 Skopia) |
| **Lacunas registradas** | Sem capturas individuais de Produtividade (Focus Dock), Modo Noturno, Configurações e viewport desktop/tablet; conclusões nesses pontos apoiadas em código e marcadas para validação visual/prototipação |
| **Estado Git do Skopia (pós-pesquisa)** | Branch `main`, `HEAD` `888eea0b3dfa1bee29c8cfd7c095d1da143c347f`, `git status --short` **vazio** (nenhum arquivo alterado no repositório) |
| **Efeitos colaterais declarados** | Nenhum arquivo, issue, PR, label, commit ou recurso de produção foi alterado. Clones temporários somente leitura (`scratch/kb-vault-slice` e `scratch/focus-dock`) e este relatório existem apenas no diretório interno de artefatos da sessão. |