# PRD: skopia

**Status:** rascunho · **Atualizado em:** 2026-11-23

## Resumo
Painel de mesa para um celular na horizontal: informação de relance e ações de um ou dois toques. Substitui o Focus Dock, que usa o Google como fonte de agenda e tarefas. O skopia usa o kairo para isso e tem um único usuário, o dono do projeto.

## Problema
O Focus Dock funciona, mas está preso ao Google: o login e a agenda e as tarefas dependem do mesmo token do Google, e o cadastro está aberto. Além disso, o código tem componentes de 1.000 linhas sem testes, código morto e preferências guardadas em dois lugares. Hoje o dono usa o dock todo dia, numa tela de 667 x 375 px, e não quer perder esse uso durante a troca. O levantamento completo está em `docs/levantamento/`.

## Público
Um único usuário: o dono do projeto. Usa o painel em um celular deitado na mesa, em paisagem, para ver a hora, o clima, o próximo compromisso, as tarefas e controlar a música. Não há cadastro nem outros perfis.

## Objetivos e métricas de sucesso
| Objetivo | Como medir | Meta do MVP |
|---|---|---|
| Substituir o Focus Dock no uso diário | Dock desligado e substituído pelo skopia, sem voltar atrás | Painéis obrigatórios (F1 a F12) em produção |
| Tirar a dependência do Google | Chamadas ao Google no código e nas credenciais | Zero |
| Ter painéis testados | Testes automatizados nos painéis obrigatórios | Todos os painéis obrigatórios com teste |

## Escopo do MVP
| ID | Funcionalidade | Prioridade | Descrição |
|---|---|---|---|
| F1 | Painel Hoje | obrigatória | Relógio principal e relógios de outros fusos, clima resumido, próximo compromisso e tarefas do dia. Dados do kairo. |
| F2 | Carrossel de painéis | obrigatória | Um painel por tela, com swipe, setas do teclado e pontos de navegação. Painel inicial configurável, painéis ocultos e ordem. |
| F3 | Agenda | obrigatória | Calendário mensal com marca nos dias que têm evento. Só leitura, com dados do kairo. |
| F4 | Tarefas | obrigatória | Lista de tarefas do kairo com filtros (próximas, sem data, concluídas). Concluir pela API. Criar tarefa abre o kairo. |
| F5 | Clima | obrigatória | Previsão detalhada pelo Open-Meteo, no local configurado. |
| F6 | Modo noturno | obrigatória | Relógio e clima em tela escura, por horário configurado. Modo de baixo consumo que pausa as atualizações. |
| F7 | Produtividade | obrigatória | Pomodoro (foco, pausa curta, pausa longa) e timer, sincronizados no servidor, com alerta visual, som, vibração e notificação. |
| F8 | Spotify | obrigatória | Tocando agora com atualização a cada 5 s, controles (tocar, pausar, anterior, próxima, aleatório, repetir, volume), playlists e dispositivos. OAuth do usuário. |
| F9 | Mapa Windy | obrigatória | Mapa meteorológico do Windy embutido. |
| F10 | Login | obrigatória | E-mail e senha de usuário único, sem tela de cadastro. |
| F11 | Atualização de dados | obrigatória | Cada fonte atualiza no seu intervalo, só com o painel visível. Estados mostrados: carregando, atualizado, desatualizado, erro, pausado e sem autorização. Cache de leitura para abrir com dado antigo. |
| F12 | Configurações | obrigatória | Tema, cor de ação e layout (por enquanto um layout só, sem opção para escolher), local do clima, relógios, painéis e preferências do modo noturno e da produtividade. Preferências guardadas só no servidor. |
| F13 | Casa | desejável | Dispositivos favoritos do Home Assistant: ligar e desligar, brilho, cortinas e cenas. |
| F14 | Status dos projetos | desejável | Painel com o status dos projetos do GitHub, como uma daily: o que está em andamento e o que espera o dono. Token do GitHub só de leitura. |
| F15 | Finanças | depois | Carteira do ankyra. Depende da API do ankyra. |
| F16 | Voz | depois | Agente de voz com ferramentas sobre os outros painéis. |

## Fora de escopo
- **Filmes e músicas do Jellyfin**: mais de 2.200 linhas de interface e um player de vídeo que não cabe bem num dock de 667 px. Cortado.
- **Login com Google e leitura do Google Calendar e Google Tasks**: a fonte de agenda e tarefas passa a ser o kairo. Sem migração de dados do Focus Dock: as preferências são recriadas à mão.
- **Criar, editar e remover tarefas e eventos pelo skopia**: criar tarefa abre o kairo. A escrita pela API fica limitada a concluir tarefa.
- **Edição falsa de agenda**: o Focus Dock deixa criar eventos só na memória do navegador. Não será reproduzido.
- **Deploy automático por merge na `main`**: o deploy de produção é manual e confirmado.
- **Painel de finanças e agente de voz no MVP**: entram depois, como F15 e F16.

## Requisitos não funcionais
- **Tela:** layout feito para paisagem em 667 x 375 px primeiro, com leitura de relance e até dois toques por ação.
- **UX e UI:** o mesmo nível de refinamento do Focus Dock, que o dono considera muito bom, como ponto de partida. Os princípios de `PRODUCT.md` e `DESIGN.md` ("glanceable, not engaging", tecnologia calma) valem como critério de aceite de cada painel. O sistema visual é revisado na primeira issue com interface.
- **Segurança:** o servidor guarda os segredos das integrações cifrados; nenhum segredo vai para o navegador. A conta tem uma única senha, com limite de tentativas no login.
- **Testes:** cada painel obrigatório tem teste automatizado e pelo menos um teste ponta a ponta do carrossel. O Focus Dock não tem nenhum teste de interface, e isso não se repete.
- **Desempenho:** dados que mudam (Spotify, tarefas) atualizam sem recarregar a página. Painel fora da tela não consome requisição.
- **Idioma:** interface em português.
- **Acessibilidade:** texto legível em tela de celular ao sol e à noite; o modo noturno precisa de baixo brilho.

## Restrições e premissas
- **Stack:** escolhida na primeira issue, pela regra do `AGENTS.md` (LTS mais recente do Node e versões estáveis das dependências). O levantamento não fixa versões.
- **Fonte de agenda e tarefas:** a API v1 do kairo (`/api/v1/eventos`, `/tarefas`, `/listas`) com token de API. A API tem leitura e uma única escrita, concluir tarefa, que exige um token de escopo "leitura e conclusão" (ADR 0020 do kairo). O kairo não reabre tarefa. O token do skopia é de escopo "leitura" até a issue 12 (#16), que pede o de conclusão.
- **Dependências externas:** Spotify (OAuth próprio), Open-Meteo, Windy (embed). A Casa usa o Home Assistant a partir do servidor, do mesmo jeito que o kairo.
- **Convivência:** o Focus Dock segue em produção até o dono decidir desligá-lo. Ninguém faz push no repositório do Focus Dock durante a convivência, porque o deploy dele é contínuo.
- **Reaproveitamento:** cópia seletiva, issue a issue, conforme `docs/levantamento/reaproveitamento.md`. Nenhuma dependência de código entre os dois repositórios.

## Riscos
| Risco | Impacto | Mitigação |
|---|---|---|
| Painéis demais para a primeira entrega | Alto | Fatiamento por marcos, com o Hoje e a Agenda primeiro; desejáveis e depois ficam fora do MVP |
| Spotify: OAuth próprio e atualização a cada 5 s podem bater no limite da API | Médio | Atualizar só com o painel visível; reaproveitar o intervalo do Focus Dock, que funciona hoje |
| Duas instâncias de painel ao mesmo tempo (Focus Dock e skopia) confundem o uso | Baixo | Trocar o domínio só quando o dono decidir desligar o Focus Dock |
| Mapa Windy e Open-Meteo são serviços de terceiros | Baixo | Falha de um não derruba os outros painéis; estado de erro visível |

## Perguntas em aberto
- **Link para criar tarefa no kairo:** o kairo tem uma URL que abre a criação de tarefa? (levantamento: a confirmar)
- **Status dos projetos (F14):** o que mostrar exatamente, e com que frequência atualizar. Decide o dono do projeto.
- **PWA (manifest e ícones):** o Focus Dock tem, a confirmar se o uso depende disso.

## Fatiamento
Itens de 1 a 2 dias de trabalho humano, agrupados por marco e em ordem de dependência dentro de cada marco. O número do item é fixo: não renumere; item novo recebe o próximo número livre.

### M1 · Base (F2, F10, F11, F12)
- **1.** Base do projeto: stack na LTS, CI com lint, testes e build, e Docker (base) · #5
- **2.** Login com e-mail e senha, usuário único, sem cadastro (F10) · depende de 1 · #6
- **3.** Carrossel de painéis com swipe, setas e pontos (F2) · depende de 1 · #7
- **4.** Registro de painéis: ordem, ocultar e painel inicial (F2) · depende de 3 · #8
- **5.** Runtime de atualização por fonte, com estados e cache de leitura (F11) · depende de 1 · #9
- **6.** Preferências no servidor, com tema, cor de ação e layout (F12; o layout tem uma opção só por enquanto, e a configuração dos painéis entra aqui) · depende de 2, 3 · #10

### M2 · Agenda e tarefas do kairo (F1, F3, F4)
- **7.** Cliente da API v1 do kairo, com token no servidor (base) · depende de 1 · #11
- **8.** Painel Hoje: relógio principal e relógios de outros fusos (F1) · depende de 3, 6 · #12
- **9.** Painel Hoje: próximo compromisso e tarefas do dia (F1) · depende de 7, 8 · #13
- **10.** Agenda mensal com marca nos dias com evento (F3) · depende de 3, 7 · #14
- **11.** Tarefas: lista e filtros (próximas, sem data, concluídas) (F4) · depende de 3, 7 · #15
- **12.** Tarefas: concluir pela API; criar tarefa abre o kairo (F4) · depende de 11 · #16

### M3 · Clima e modo noturno (F5, F6)
- **13.** Clima detalhado com Open-Meteo e local nas configurações (F5) · depende de 3, 5 · #24
- **14.** Modo noturno: relógio e clima em tela escura, por horário, com baixo consumo (F6) · depende de 13, 6 · #25

### M4 · Produtividade, Spotify e mapa (F7, F8, F9)
- **15.** Pomodoro e timer sincronizados no servidor (F7) · depende de 2, 3 · #37
- **16.** Alertas do pomodoro: visual, som, vibração e notificação (F7) · depende de 15 · #38
- **17.** Spotify: OAuth do usuário, tocando agora e controles (F8) · depende de 2, 5 · #39
- **18.** Spotify: playlists e dispositivos (F8) · depende de 17 · #40
- **19.** Mapa Windy embutido (F9) · depende de 3 · #41

## Histórico
- 2026-11-23: criação, a partir do levantamento do Focus Dock em `docs/levantamento/` e das decisões D1 a D5.

### Mudanças
| Data | Tipo | F | Motivo | Decisão | Issues |
|---|---|---|---|---|---|
| 2026-11-25 | ajuste | F12 | Na triagem da #10, o usuário respondeu que o layout tem "só uma opção por enquanto" | O layout não ganha preferência nem controle; a #10 guarda tema, cor de ação e painéis | #10 |
| 2026-11-25 | ajuste | F4, F20 | O kairo implementou a conclusão de tarefa pela API (ADR 0020, aceito) e não reabre tarefa. A escrita é só concluir, com escopo "leitura e conclusão" no token | F4 e o fora de escopo passam a dizer só concluir; a conclusão deixa de estar em andamento no kairo | #16 |
