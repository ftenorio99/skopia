# Funcionalidades do Focus Dock

Inventário do que o Focus Dock faz hoje. Os IDs `L<n>` são deste levantamento, para referência nas decisões; não são os IDs `F<n>` do PRD do skopia.

## Navegação e estrutura

| ID | Funcionalidade | Evidência | Estado |
|---|---|---|---|
| L1 | Carrossel horizontal de painéis, um por tela (667 x 375 px, paisagem), com pontos de navegação, swipe e setas do teclado | `app/page.tsx` | usado |
| L2 | Configuração dos painéis: ordem, painéis ocultos, painel inicial | `lib/dock-panels.ts`, `components/settings-panel.tsx` | usado |
| L3 | Rotação automática entre painéis a cada 60 s | `app/page.tsx` | a confirmar |
| L4 | Modo noturno (NightDock): relógio e clima em tela escura, por horário configurado ou por comando de voz, com modo de baixo consumo que pausa as atualizações | `components/night-dock.tsx`, `lib/dock-settings.ts` | usado |
| L5 | Tema, cor de ação e modo de layout escolhidos pelo usuário | `lib/dock-theme.ts`, `components/dock-theme-provider.tsx` | usado |
| L6 | Painel de configurações (sobreposto, botão no canto): perfil, local do clima, relógios, integrações, painéis, aparência, produtividade, sinais recentes de falha | `components/settings-panel.tsx` (1.521 linhas) | usado |

## Painéis

12 painéis, registrados em `lib/dock-panels.ts`.

| ID | Painel | O que faz | Fonte de dados | Evidência | Estado |
|---|---|---|---|---|---|
| L7 | Hoje | Relógio principal e relógios secundários (fusos), clima, próximo compromisso, tarefas do dia | Open-Meteo, Google Calendar, Google Tasks | `components/today-panel.tsx`, `components/today-tasks.tsx` | usado |
| L8 | Voz | Agente de voz por WebRTC com 16 ferramentas (abaixo) | OpenAI Live (`gpt-live-1`, modelo de apoio `gpt-5.6-terra`, voz `marin`), chave OpenAI por usuário | `components/voice-agent-panel.tsx`, `hooks/use-live-agent.ts`, `hooks/live-tools.ts`, `lib/live-agent.ts` | usado |
| L9 | Clima | Previsão detalhada | Open-Meteo, local do perfil | `components/weather-forecast.tsx`, `lib/operations/weather.ts` | usado |
| L10 | Produtividade | Pomodoro (foco, pausa curta, pausa longa) e timer, com alerta visual, som, vibração e notificação; sessão sincronizada no servidor; planejamento do foco com próximos compromissos e tarefas | Postgres, Google Calendar, Google Tasks | `components/productivity-hub.tsx`, `components/focus-planning-panel.tsx`, `lib/productivity-*.ts`, `app/api/productivity/session/route.ts` | usado |
| L11 | Agenda | Calendário mensal com os eventos dos calendários Google escolhidos; marca os dias com evento | Google Calendar (só leitura) | `components/agenda.tsx`, `app/api/calendar-events/route.ts`, `app/api/calendar-list/route.ts` | usado |
| L12 | Agenda: criar, editar, remover e concluir evento | Só na memória do navegador; some ao recarregar | nenhuma | `components/agenda.tsx` | parcial (ver problemas) |
| L13 | Tarefas | Lista por lista do Google Tasks, filtros (próximas, sem data, concluídas), paginação, **criar tarefa** (título, detalhes, prazo) e **marcar como concluída ou pendente** | Google Tasks (leitura e escrita) | `components/tasks-panel.tsx`, `app/api/google-tasks/route.ts`, `lib/google-tasks.ts` | usado |
| L14 | Casa | Dispositivos favoritos do Home Assistant: ligar e desligar, brilho, cortinas (abrir, fechar, parar), cenas; catálogo para escolher favoritos | Home Assistant (URL e token por usuário) | `components/home-assistant-panel.tsx`, `lib/home-assistant.ts`, `app/api/home-assistant/*` | usado |
| L15 | Finanças | Carteira: investido, caixa, ativos, alocação por ativo e desvio da cesta ativa | Paridade Risco (`paridade-risco-mobile`), login por e-mail e senha guardado cifrado | `components/finance-panel.tsx`, `lib/finance.ts`, `app/api/finance/*` | usado |
| L16 | Filmes | Catálogo do Jellyfin com busca, filtros por gênero e ano, paginação e player com faixas de áudio, legendas, gestos e avanço de 10 s | Jellyfin (usuário e senha por usuário) | `components/jellyfin-panel.tsx` (1.241 linhas), `lib/jellyfin.ts`, `app/api/jellyfin/*` | usado |
| L17 | Músicas | Biblioteca do Jellyfin por álbum, filtros, player com fila, repetir, aleatório, volume | Jellyfin | `components/jellyfin-music-panel.tsx` (976 linhas) | usado |
| L18 | Spotify | Tocando agora, controles (tocar, pausar, anterior, próxima, aleatório, repetir, volume), playlists, dispositivos | Spotify (OAuth por usuário) | `components/spotify-expanded-panel.tsx`, `lib/spotify.ts`, `app/api/spotify*` | usado |
| L19 | Mapa | Mapa meteorológico do Windy embutido (iframe), com camada trocável por voz | Windy (embed) | `components/windy-map.tsx` | usado |

## Agente de voz: ferramentas

Definidas em `lib/live-agent.ts` e executadas no navegador em `hooks/live-tools.ts`.

| Grupo | Ferramentas |
|---|---|
| Consulta | `get_current_weather`, `get_today_events`, `get_upcoming_events`, `get_spotify_status`, `get_home_status`, `get_productivity_status`, `get_finance_summary`, `get_tasks` |
| Ação | `spotify_control`, `spotify_play_content`, `home_assistant_control`, `productivity_control`, `create_task`, `windy_set_overlay`, `navigate_dock`, `toggle_night_dock` |

`create_task` escreve no Google Tasks.

## Conta e configurações

| ID | Funcionalidade | Evidência | Estado |
|---|---|---|---|
| L20 | Login só com conta Google (Better Auth, provedor social), sem lista de contas permitidas | `lib/auth.ts`, `components/auth-gate.tsx` | usado |
| L21 | Perfil por usuário no banco: local do clima, calendários, favoritos da casa, modo noturno, produtividade, aparência, painéis, relógios | `db/schema.ts` (`user_profiles`), `app/api/profile/route.ts` | usado |
| L22 | Segredos de integração por usuário, cifrados (AES-256-GCM): Home Assistant, Jellyfin, OpenAI, Paridade Risco, Spotify | `lib/integration-secrets.ts`, `lib/crypto.ts` | usado |
| L23 | Cache das respostas no `localStorage` por usuário, para abrir com dado antigo enquanto atualiza | `lib/user-cache.ts` | usado |
| L24 | Registro de falhas da sessão (sem contador), mostrado nas configurações | `components/dock-runtime-provider.tsx` | usado |
| L25 | PWA (manifest e ícones) | `public/manifest.json` | a confirmar |

## Frequência de atualização

Definida em `lib/dock-runtime.ts`. Toda fonte só atualiza com o painel visível (`activeOnly`), exceto o clima do modo noturno.

| Fonte | Intervalo | Considerado velho após |
|---|---|---|
| Spotify, tocando agora | 5 s | 30 s |
| Home Assistant, Spotify dispositivos | 30 s | 2 min |
| Tarefas | 1 min | 3 min |
| Agenda, finanças, Jellyfin | 5 min | 15 min |
| Clima | 15 min | 30 min |
| Clima do modo noturno | 15 min (30 min em baixo consumo) | 1 h |
