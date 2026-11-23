# Reaproveitamento do Focus Dock

O que trazer do Focus Dock (`blackboxinovacao-tech/smart-desk-dock-ui`), o que adaptar e o que deixar, a partir das decisões em [decisoes.md](decisoes.md). É o único documento do skopia que cita aquele repositório além do levantamento.

Regra geral: **portar por cópia seletiva, issue a issue**, sem dependência entre os repositórios. Código portado passa pelos portões de qualidade daqui (`make test`, `make lint`), ganha testes quando não tiver e registra na issue o arquivo de origem.

## O que muda de conceito

| Focus Dock | skopia |
|---|---|
| Login com Google; o token do login lê a agenda e escreve tarefas | Usuário único com e-mail e senha (Better Auth), sem cadastro (D2) |
| Agenda e tarefas do Google | Agenda e tarefas do kairo, pela API v1; conclui tarefa pela API, cria tarefa abrindo o kairo (D1) |
| Vários usuários, cada um com perfil e segredos no banco | Um usuário: preferências no banco, segredos de integração no ambiente do servidor quando possível |
| Preferências no banco e no `localStorage` | Uma fonte só: o banco. O `localStorage` só para cache de leitura |
| 12 painéis | MVP com 8; Casa e Status dos projetos desejáveis; Finanças e Voz depois; Jellyfin cortado (D3) |
| Deploy contínuo pelo Watchtower | Deploy de produção manual e confirmado, como o kairo (`make prod-deploy`) |

## Trazer e adaptar

| Origem no Focus Dock | O quê | Adaptação | Painel |
|---|---|---|---|
| `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json` | Princípios ("glanceable, not engaging", 1 a 2 toques, tecnologia calma, paisagem primeiro) e sistema visual | Base do `docs/design.md` do skopia, revisado na primeira issue com interface | todos |
| `lib/dock-runtime.ts`, `components/dock-runtime-provider.tsx` | Agendador por fonte, pausa de painel invisível, estados `stale` e `unauthorized`, baixo consumo | Manter a ideia e a tabela de intervalos; reescrever com testes | todos |
| `lib/operations/errors.ts`, `lib/http/operation-response.ts` | Contrato de erro (`code`, `category`, `message`, `hint`) | Portar quase sem mudança | todos |
| `lib/dock-panels.ts` | Registro dos painéis, ordem, ocultos, painel inicial | Portar com a lista nova de painéis | L1, L2 |
| `app/page.tsx` | Carrossel com snap, pontos, setas, rotação automática | Reescrever menor, separando estado e interface | L1, L3 |
| `components/night-dock.tsx`, `lib/dock-settings.ts` | Modo noturno por horário e baixo consumo | Preferência só no banco | L4 |
| `components/today-panel.tsx`, `today-tasks.tsx` | Painel Hoje: relógios, clima, próximo compromisso, tarefas do dia | Dados do kairo | L7 |
| `lib/operations/weather.ts`, `components/weather-forecast.tsx` | Open-Meteo, com testes | Portar; local por configuração | L9 |
| `components/productivity-hub.tsx`, `lib/pomodoro-session.ts`, `lib/productivity-*.ts`, `app/api/productivity/session/route.ts` | Pomodoro e timer sincronizados no servidor, alertas | Quebrar o componente de 878 linhas; tirar a cópia no `localStorage` | L10 |
| `components/agenda.tsx` | Calendário mensal com marca nos dias com evento | Dados do kairo; tirar os eventos de exemplo e a edição falsa | L11 |
| `components/tasks-panel.tsx` | Lista, filtros, concluir | Dados do kairo; concluir pela API; "nova tarefa" vira link para o kairo | L13 |
| `lib/spotify.ts`, `components/spotify-expanded-panel.tsx`, `app/api/spotify*` | Spotify como está hoje (decisão: "fazer igual") | Portar com os testes de `lib/spotify.test.ts`; OAuth do Spotify para o usuário único | L18 |
| `components/windy-map.tsx` | Mapa do Windy embutido | Portar | L19 |
| `lib/home-assistant.ts`, `lib/operations/home-assistant-policy.ts`, `components/home-assistant-panel.tsx` | Casa, com a política de hosts permitidos e os testes | Desejável: portar depois do MVP | L14 |
| `lib/crypto.ts` | AES-256-GCM | Só se ainda houver segredo no banco; sem recuo para o segredo da sessão | — |

## Não trazer

- Login com Google, `lib/google-*.ts`, rotas `calendar-*` e `google-tasks`.
- Perfil e segredos por usuário (`user_profiles` com 28 colunas, `user_integration_secrets` genérico): o modelo de dados nasce de novo para um usuário.
- Agente de voz (adiado) e o segundo agente Realtime, morto.
- Jellyfin inteiro: painéis de filmes e músicas, `lib/jellyfin*.ts`, 10 rotas.
- Finanças pelo Paridade Risco: quando voltar, consome o ankyra.
- Os 45 componentes do shadcn sem uso, as imagens de exemplo, o `spotify-bar.tsx`, o `use-pomodoro.ts`.
- `AGENTS.md` e `CLAUDE.md` do Focus Dock: aqui valem as regras da fábrica.
- Deploy pelo Watchtower.

## Dependências de outros projetos

| Projeto | O que o skopia precisa | Situação |
|---|---|---|
| kairo | Concluir tarefa pela API (escrita mínima) | Fora do escopo do PRD do kairo hoje: precisa de `/fabrica:prd` no kairo, com análise de impacto, antes da issue de tarefas do skopia |
| kairo | Link direto para criar tarefa | A confirmar se o kairo tem uma URL que abre a criação de tarefa |
| ankyra | API para o painel de finanças | Futuro; fora do MVP |
| GitHub | Dados do painel Status dos projetos | Desejável; a definir no PRD (token só de leitura) |
