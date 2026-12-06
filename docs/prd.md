# PRD: skopia

**Status:** ativo · **Atualizado em:** 2026-12-05

## Resumo
Painel pessoal de mesa em aplicação web, pensado para um celular em modo paisagem (667 × 375 px): informação de relance, baixa distração e ações de um ou dois toques. Substitui o Focus Dock (trocando Google Agenda e Google Tasks pelo kairo) e evolui seletivamente para uma interface pessoal de contexto, produtividade e atenção, integrada aos serviços utilizados pelo dono do projeto. Usuário único, sem cadastro.

**Identidade e posicionamento:** assim como o Focus Dock de origem, o skopia tem proposta pessoal, autoral e especializada. Ele não compete por quantidade de widgets, integrações ou montagem livre de dashboards. Cada painel é previamente concebido, planejado e projetado para uma finalidade específica, de modo que o usuário não precise montar sua experiência a partir de blocos genéricos. A personalização ocorre dentro de experiências cuidadosamente projetadas (conteúdo, fontes, preferências, tema, ordem e visibilidade dos painéis). O diferencial pretendido é a qualidade funcional, visual e de experiência de cada painel, preservando o Design System Cabine (`docs/design.md`), a legibilidade de relance, os alvos de toque e a adequação ao dispositivo físico em paisagem.

**Fronteiras do produto:** o skopia não será transformado em orquestrador de agentes, sistema de gerenciamento de projetos, sistema de gestão financeira, plataforma genérica de widgets, aplicativo dependente de daemon desktop nem aplicativo nativo Android ou iOS nesta fase.

## Problema
O Focus Dock funciona, mas está preso ao Google: o login e a agenda e as tarefas dependem do mesmo token do Google, e o cadastro está aberto. Além disso, o código tem componentes de 1.000 linhas sem testes, código morto e preferências guardadas em dois lugares. Hoje o dono usa o dock todo dia, numa tela de 667 x 375 px, e não quer perder esse uso durante a troca. O levantamento completo está em `docs/levantamento/`.

## Público
Um único usuário: o dono do projeto. Usa o painel em um celular deitado na mesa, em paisagem, para ver a hora, o clima, o próximo compromisso, as tarefas e controlar a música. Não há cadastro nem outros perfis.

## Objetivos e métricas de sucesso
| Objetivo | Como medir | Meta |
|---|---|---|
| Concluir a base funcional do MVP (M1–M4) | 7 painéis do carrossel e capacidades F1 a F12 implementados e testados | Atingido (itens 1–19 entregues; F7, F8 e F9 homologados individualmente) |
| Substituir o Focus Dock no uso diário (M5) | Dock desligado após homologação integrada em dispositivo físico e aprovação humana explícita | Paridade operacional (PWA standalone iOS e isolamento de falhas por painel), produção estável por 1 ciclo dia/noite, backup, restauração e rollback testados |
| Tirar a dependência do Google em agenda, tarefas e autenticação | Chamadas às APIs de Google Calendar, Google Tasks e login Google no código e nas credenciais | Zero (atingido e mantido; restrito às fontes de agenda, tarefas e login, salvo auditoria mais abrangente) |
| Ter painéis testados | Testes automatizados (unitários, banco e E2E) nos painéis obrigatórios | Todos os painéis obrigatórios cobertos (atingido e mantido) |
| Centralizar sinais de atenção de projetos (M6) | Painel especializado Central de Atenção (F14) operando em leitura sobre o GitHub | Itens que exigem intervenção humana visíveis de relance, com links oficiais e tratamento de indisponibilidade |

## Escopo e requisitos (F1–F16)
Os requisitos `F1`–`F12` distinguem **7 painéis do carrossel** (`Hoje` / F1, `Agenda` / F3, `Tarefas` / F4, `Clima` / F5, `Produtividade` / F7, `Spotify` / F8 e `Mapa Windy` / F9) das **5 capacidades funcionais e transversais** (`Carrossel` / F2, `Modo noturno` / F6, `Login` / F10, `Atualização de dados` / F11 e `Configurações` / F12).

| ID | Funcionalidade | Prioridade / Marco | Estado efetivo | Descrição |
|---|---|---|---|---|
| F1 | Painel Hoje | obrigatória · M2 (evolução M7) | Implementado · pendente homologação integrada | Relógio principal e relógios de outros fusos, clima resumido, próximo compromisso e tarefas do dia (kairo). Em M7 (planejado, regras a definir): informações contextuais dos próximos compromissos e avaliação de micro-timeline do dia. |
| F2 | Carrossel de painéis | obrigatória · M1 / M5 (avaliação M7) | Implementado (#7, #8) · paridade de isolamento de falhas em M5 | Um painel por tela, com swipe, setas do teclado e pontos de navegação; painel inicial, painéis ocultos e ordem configuráveis. Em M5: recuperação de paridade operacional com isolamento de falhas de renderização por painel (`ErrorBoundary`, novo requisito transversal de resiliência). Em M7 (planejado, regras a definir): avaliação de regras contextuais opcionais. |
| F3 | Agenda | obrigatória · M2 (avaliação M7) | Implementado · pendente homologação integrada | Calendário mensal com marca nos dias que têm evento. Só leitura, com dados do kairo. Participa da avaliação de micro-timeline do dia em M7. |
| F4 | Tarefas | obrigatória · M2 | Implementado · pendente homologação integrada | Lista de tarefas do kairo com filtros (próximas, sem data, concluídas). Concluir pela API (`leitura e conclusão`). Criar tarefa abre o kairo (`/tarefas`). |
| F5 | Clima | obrigatória · M3 | Implementado · pendente homologação integrada | Previsão detalhada pelo Open-Meteo, no local configurado. |
| F6 | Modo noturno | obrigatória · M3 / M5 | Implementado · pendente homologação integrada (ciclo dia/noite) | Relógio e clima em tela escura com redução de luminância visual da interface (sem controle físico do brilho do dispositivo), por horário configurado, e modo de baixo consumo que pausa o runtime principal. Em M5: validação em ciclo completo dia/noite; ajuste noturno por toque registrado apenas como melhoria opcional não bloqueante. |
| F7 | Produtividade | obrigatória · M4 (evolução M7) | Implementado e homologado individualmente (#38 / PR #44) · pendente homologação integrada | Pomodoro (foco, pausa curta, pausa longa) e timer, sincronizados no servidor, com alerta visual, som, vibração e notificação. Em M7 (planejado, regras a definir): Tarefa em Foco vinculada a uma tarefa do kairo ou intenção de foco. |
| F8 | Spotify | obrigatória · M4 | Implementado e homologado individualmente (#39 / PR #46, com ressalva de controle remoto de volume no iPhone; #40 / PR #47, com 22 verificações humanas em iPhone 8 e PC) · pendente homologação integrada | Tocando agora com atualização a cada 5 s, controles (tocar, pausar, anterior, próxima, aleatório, repetir, volume), playlists e dispositivos. OAuth do usuário com tokens cifrados no servidor. |
| F9 | Mapa Windy | obrigatória · M4 | Implementado e homologado individualmente (#41 / PR #45) · pendente homologação integrada | Mapa meteorológico oficial do Windy embutido sob demanda, com CSP restrita e fallback de carregamento. |
| F10 | Login | obrigatória · M1 / M5 | Implementado · pendente validação standalone/produção | E-mail e senha de usuário único, sem tela de cadastro e com limite de tentativas. Em M5: validação de autenticação e persistência de sessão em PWA standalone (iOS) e atrás de proxy reverso. |
| F11 | Atualização de dados | obrigatória · M1 / M5 | Implementado · pendente validação de rede/ciclo real | Cada fonte atualiza no seu intervalo, só com o painel visível. Estados mostrados: carregando, atualizado, desatualizado, erro, pausado e sem autorização. Cache de leitura no `localStorage` por usuário. Em M5: validação de comportamento após interrupções de rede e ciclo dia/noite. |
| F12 | Configurações | obrigatória · M1–M4 / M6–M7 | Implementado · pendente homologação integrada | Preferências guardadas só no servidor (`user_preferences`): tema, cor de ação, ordem/visibilidade/inicial dos painéis, local do clima, relógios, modo noturno, produtividade, conexão Spotify e preferências futuras de M6+. Preserva expressamente a decisão histórica (#10) de não oferecer editor de layout nem montagem livre de widgets. |
| F13 | Casa | adiado (sem milestone) | Adiado (D06) | Dispositivos favoritos do Home Assistant: ligar e desligar, brilho, cortinas e cenas. Adiado até momento oportuno. |
| F14 | Central de Atenção | planejada · M6 (após encerramento aprovado de M5) | Não iniciado (D04) | Painel especializado de acompanhamento pessoal do trabalho, utilizando exclusivamente consulta somente leitura às fontes oficiais do GitHub (sem infraestrutura de recepção de webhooks nesta primeira fase) para projetos/repositórios configuráveis (incluindo os sem convenções da Fábrica): issues e PRs que requerem atenção humana (escalonados, ações externas pendentes, SPECs aguardando aprovação conforme estados reais da Fábrica, demandas aguardando informação, PRs prontos para revisão, CI com falha), itens em andamento e atividades concluídas recentemente, com links oficiais e tratamento de indisponibilidade e dados desatualizados. |
| F15 | Finanças | adiado (sem milestone) | Adiado (D07) | Visualização de relance da carteira consumindo exclusivamente informações disponibilizadas por uma API adequada do Ankyra, seguindo o mesmo princípio arquitetural da integração com o kairo. Adiado até o Ankyra estar pronto. |
| F16 | Voz | adiado (sem milestone) | Adiado (D07) | Agente de voz com ferramentas sobre os painéis do skopia. Adiado até momento oportuno. |

## Fora de escopo
- **Filmes e músicas do Jellyfin**: mais de 2.200 linhas de interface e um player de vídeo que não cabe bem num dock de 667 px. Cortado.
- **Login com Google e leitura do Google Calendar e Google Tasks**: a fonte de agenda e tarefas passa a ser o kairo. Sem migração de dados do Focus Dock: as preferências são recriadas à mão.
- **Criar, editar e remover tarefas e eventos pelo skopia**: criar tarefa abre o kairo. A escrita pela API fica limitada a concluir tarefa.
- **Edição falsa de agenda**: o Focus Dock deixa criar eventos só na memória do navegador. Não será reproduzido.
- **Deploy automático por merge na `main`**: o deploy de produção é manual e confirmado.
- **Descaracterização do produto**: o skopia não se tornará orquestrador de agentes, sistema de gerenciamento de projetos, sistema de gestão financeira, plataforma genérica de widgets, aplicativo dependente de daemon desktop nem aplicativo nativo Android ou iOS nesta fase.
- **Personalização estrutural livre**: sem editor de layout, sem múltiplos modos de layout (decisão histórica da F12 / #10) e sem montagem de dashboards a partir de blocos/widgets genéricos pelo usuário. A personalização fica limitada a conteúdo, fontes, preferências, tema, cor de ação, ordem, painel inicial e visibilidade dos painéis.
- **Mutações no GitHub, recepção de webhooks e sessões locais na Fase 1 de F14**: a primeira fase da Central de Atenção utiliza exclusivamente consulta somente leitura às fontes oficiais do GitHub. O skopia não executa agentes, não aprova SPECs, não realiza merges nem altera estados no GitHub; não implementa infraestrutura de recepção de webhooks nesta primeira fase (a recepção de eventos poderá ser avaliada futuramente, mediante necessidade comprovada e aprovação explícita do mantenedor); não exige alterações na Fábrica Next ou nos harnesses; não presume labels sem confirmação; e não monitora sessões locais de agentes na Fase 1.
- **Integração financeira direta com bancos ou corretoras**: F15 só existirá consumindo a API do Ankyra (que permanece responsável pela gestão financeira), sem criar demandas no Ankyra para antecipá-lo.
- **Capacidades condicionais fora do obrigatório de M5**: Screen Wake Lock, proteção OLED / Pixel Shift (dispositivo de referência atual é um iPhone 8 com tela LCD), modo offline completo, Sinal de Mesa e webhooks genéricos permanecem fora de compromisso.
- **Casa (F13), Finanças (F15) e Voz (F16)**: adiados, sem milestone definido.

## Requisitos não funcionais
- **Tela:** layout feito para paisagem em 667 × 375 px primeiro (referência: Apple iPhone 8, tela LCD), com leitura de relance, alvos de toque de pelo menos 44 px, respeito a `safe-area-inset-*` e até dois toques por ação principal.
- **Princípios de UI/UX e excelência visual:**
  - *Experiência autoral e previamente planejada:* cada painel é concebido para uma finalidade específica, sem delegar ao usuário a montagem de telas a partir de blocos genéricos.
  - *Especialização visual por domínio:* não reduzir os painéis a uma composição repetitiva de cartões genéricos; empregar visualizações de dados, gráficos especializados, indicadores de estado e tendência, representações temporais, hierarquia tipográfica, controles contextuais, composições específicas do domínio e estados completos (carregamento, vazio, desatualizado, indisponibilidade, erro e sem autorização) quando funcionalmente relevantes.
  - *Modernidade e evolução seletiva dos componentes:* preservar o Design System Cabine (`docs/design.md`) e a arquitetura atual sem obrigação permanente de usar exclusivamente componentes próprios. O skopia pode aproveitar seletivamente componentes modernos, bibliotecas de visualização de dados e soluções especializadas do ecossistema React quando agregarem valor concreto à experiência de um painel — sempre como ferramenta para construir experiências especializadas, nunca como plataforma de montagem de dashboards pelo usuário. Toda adoção deve ser fundamentada na especificação (`specs/SPEC-<nº>.md`) considerando qualidade visual e adequação funcional, acessibilidade, desempenho no dispositivo de referência, compatibilidade com o Design System Cabine, manutenção e maturidade, licenciamento e impacto nas dependências e na complexidade do projeto, passando pela aprovação humana da SPEC no fluxo existente da Fábrica. Não substituir automaticamente componentes existentes nem flexibilizar automaticamente as regras do Design System Cabine (movimento, contraste, tipografia, espaçamento ou interação); eventuais evoluções do Design System exigem proposta e aprovação explícita.
  - *Coerência visual sem uniformidade obrigatória de composição:* cada painel pode ter composição própria dentro da identidade compartilhada do Cabine.
  - *Personalização controlada, baixa carga cognitiva, leitura de relance, tecnologia calma e interações previsíveis:* sofisticação visual não implica aumento de distração ("glanceable, not engaging").
  - *Qualidade visual como requisito de produto e critério de aceite:* a qualidade de UI/UX compõe o aceite de cada entrega.
- **Planejamento visual nas especificações:** funcionalidades que introduzam painéis ou alterações significativas de interface devem abordar na especificação: objetivo da experiência, hierarquia das informações, composição visual, componentes e visualizações adequados ao domínio, interações e estados alternativos, restrições do dispositivo físico, prototipação visual (quando pertinente), critérios de aceite de UI/UX e evidências visuais para revisão humana. A especificação funcional não é suficiente quando decisões relevantes de experiência e composição visual permanecem indefinidas. Reutilizar os mecanismos de especificação, revisão e evidências visuais já existentes na Fábrica Next, sem criar novo processo, infraestrutura ou portão universal independente.
- **Paridade operacional e resiliência (M5):** compatibilidade como PWA standalone no iOS (manifesto, ícones, meta tags, safe areas e ativos públicos no proxy, como recuperação de paridade do Focus Dock, sem exigir offline completo); isolamento de falhas de renderização por painel no carrossel (`ErrorBoundary` por painel, recuperação de paridade do Focus Dock e requisito transversal de resiliência); recuperação limpa após interrupções de rede; e operação contínua em ciclo completo de dia e noite.
- **Operação e continuidade (M5):** deploy manual documentado em runbook, gestão e preservação dos segredos necessários à recuperação operacional, backup e restauração verificáveis do PostgreSQL, compatibilidade de migrações do banco e procedimento validado de rollback da aplicação.
- **Segurança:** o servidor guarda os segredos das integrações no ambiente ou cifrados no banco com chave dedicada (ADR 0002 e ADR 0006); nenhum segredo vai para o navegador. A conta tem uma única senha, com limite de tentativas no login.
- **Testes:** cada painel obrigatório tem teste automatizado (unitário/integração) e cobertura ponta a ponta (Playwright, ADR 0003). O Focus Dock não tinha testes de interface, e isso não se repete.
- **Desempenho:** dados que mudam (Spotify, tarefas) atualizam sem recarregar a página. Painel fora da tela não consome requisição.
- **Idioma:** interface em português.
- **Acessibilidade:** texto legível em tela de celular ao sol e à noite; o modo noturno reduz a luminância visual da interface (escada escura do Cabine), sem controlar o brilho físico do hardware do dispositivo.

## Restrições e premissas
- **Arquitetura e stack vigentes (D02):** monólito web Next.js (App Router) com React, TypeScript, Tailwind CSS, Vitest, Playwright, PostgreSQL, Drizzle ORM e Better Auth, gerenciado com pnpm sobre Node LTS (`.nvmrc`), conforme os ADRs 0001 a 0007, preservados nesta revisão.
- **Dispositivo de referência:** Apple iPhone 8 (tela LCD, paisagem 667 × 375 px), utilizado nas homologações reais em dispositivo físico.
- **Fonte de agenda e tarefas:** a API v1 do kairo (`/api/v1/eventos`, `/tarefas`, `/listas`) com token de API no servidor de escopo "leitura e conclusão" (ADR 0020 do kairo, entregue em #16). O kairo não reabre tarefa; criar tarefa abre `<KAIRO_API_URL>/tarefas`.
- **Demais integrações:** Spotify (OAuth próprio com tokens cifrados no banco), Open-Meteo e Windy (embed oficial). Em M6, GitHub somente leitura via servidor (ADR 0006/0007), interpretando estados reais da Fábrica quando presentes sem presumir labels e sem exigir alterações na Fábrica Next ou nos harnesses. No futuro, F15 consumirá exclusivamente a API do Ankyra (sem criar demandas antecipadas no Ankyra) e F13 usará o Home Assistant a partir do servidor.
- **Convivência:** o Focus Dock segue em produção até o dono aprovar explicitamente sua substituição ao final do M5. Ninguém faz push no repositório do Focus Dock durante a convivência, porque o deploy dele é contínuo.
- **Reaproveitamento:** cópia seletiva, issue a issue, conforme `docs/levantamento/reaproveitamento.md`. Nenhuma dependência de código entre os dois repositórios.

## Riscos
| Risco | Impacto | Mitigação |
|---|---|---|
| Painéis demais para a primeira entrega | Alto | Fatiamento por marcos; M1–M4 entregues; M6 condicionado ao encerramento de M5; F13, F15 e F16 adiados |
| Spotify: OAuth próprio e atualização a cada 5 s podem bater no limite da API | Médio | Atualizar só com o painel visível; respeitar `Retry-After` e manter o intervalo validado |
| Duas instâncias de painel ao mesmo tempo (Focus Dock e skopia) confundem o uso | Baixo | Trocar o domínio e desligar o Focus Dock só após aprovação humana explícita no encerramento do M5 |
| Mapa Windy e Open-Meteo são serviços de terceiros | Baixo | Falha de um não derruba os outros painéis; estado de erro visível e `ErrorBoundary` por painel (M5) |
| Sessão, cookies ou safe areas falharem em PWA standalone no iOS | Alto | Validar autenticação, reabertura, fluxo OAuth e layout no iPhone 8 em M5 antes de desligar o Focus Dock |
| Falha de migração, perda de dados ou indisponibilidade de segredos em produção | Médio | Runbook com backup prévio, teste de restauração, preservação de segredos, compatibilidade de migrações e procedimento validado de rollback em M5 |
| Rate limit da API do GitHub ou ausência de labels da Fábrica na Central de Atenção (M6) | Médio | Consulta somente com painel visível, cache de leitura (F11), tratamento explícito de desatualizado/indisponível e degradação segura para sinais nativos do GitHub |

## Perguntas em aberto
- **Composição visual e detalhes operacionais da Central de Atenção (M6 / F14):** composição visual definitiva do painel, frequência de atualização no runtime e conjunto inicial de repositórios monitorados (a aprovar na especificação de M6).
- **Regras funcionais detalhadas de M7 (F1, F2, F3, F4, F7):** critérios exatos de Tarefa em Foco, contexto dos próximos compromissos, formato da micro-timeline do dia e eventuais regras contextuais opcionais do carrossel (a aprovar antes de gerar itens numerados e backlog de M7).
- **Ajuste noturno por toque (F6):** melhoria opcional e não bloqueante no M5; decidir futuramente se e como será incorporada.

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

### M5 · Consolidação operacional (base, F2, F6, F10, F11)
Próxima prioridade do produto (D03): substituir efetivamente o Focus Dock em uso diário, sem exigir redesign abrangente dos painéis. A homologação integrada identifica problemas concretos de legibilidade, composição, interação e comportamento visual no dispositivo físico (tratando os que comprometam o uso adequado e registrando melhorias estéticas não bloqueantes como oportunidades futuras). O ajuste noturno por toque (F6) permanece apenas como melhoria opcional não bloqueante, sem item numerado.

- **20.** PWA standalone e compatibilidade com iOS: manifesto, ícones, meta tags, safe areas e liberação de ativos públicos no proxy (base, F10) · depende de 2 · #49
- **21.** Isolamento de falhas de renderização por painel no carrossel (`ErrorBoundary` por painel com recuperação) (base, F2) · depende de 3 · #50
- **22.** Documentação operacional, backup, recuperação e rollback: runbook de deploy manual, preservação de segredos, backup e restauração do PostgreSQL, compatibilidade de migrações e rollback da aplicação (base) · depende de 1, 2 · #51
- **23.** Deploy produtivo e configuração das integrações reais (kairo, Open-Meteo, Spotify OAuth em HTTPS, Windy e usuário único) (base, F8, F10) · depende de 20, 21, 22 · #52
- **24.** Homologação integrada em dispositivo físico (iPhone 8 LCD em modo standalone: sessão, interrupções e recuperação de rede, ciclo completo dia/noite, verificação visual e de uso) e aprovação humana da substituição do Focus Dock (base, F1–F12) · depende de 23 · #53

**Critérios de encerramento do M5:**
- PWA standalone homologada no dispositivo físico de referência.
- Sete painéis e capacidades transversais F1–F12 operacionais em produção, preservadas as ressalvas conhecidas.
- Isolamento de falhas de renderização por painel comprovado.
- Autenticação, persistência e expiração de sessão, interrupções de rede e recuperação validadas.
- Operação contínua durante pelo menos 24 horas, incluindo as transições dia/noite/dia.
- Backup e restauração verificados, incluindo os segredos necessários à recuperação operacional.
- Procedimento de rollback validado, considerando aplicação, dados e compatibilidade de migrações.
- Runbook operacional disponível.
- Aprovação humana explícita da substituição do Focus Dock.

O ajuste noturno por toque permanece opcional e não bloqueante.

### M6 · Central de Atenção (F14, F11, F12)
**Pré-requisito de execução:** M6 somente entra em execução após o encerramento aprovado do M5 (D04). Concebido como painel especializado de acompanhamento pessoal do trabalho — não como grade genérica de cartões nem espelho de listas do GitHub — com composição visual definitiva discutida e aprovada na especificação. Restrições mantidas: uso exclusivo de consulta somente leitura às fontes oficiais do GitHub, repositórios configuráveis (incluindo os sem convenções da Fábrica), sem presumir labels, sem implementar infraestrutura de recepção de webhooks nesta primeira fase (a recepção de eventos poderá ser avaliada futuramente, mediante necessidade comprovada e aprovação explícita do mantenedor), sem alterações na Fábrica Next ou nos harnesses, sem mutações no GitHub e sem monitoramento de sessões locais de agentes na Fase 1.

- **25.** Cliente GitHub somente leitura no servidor (ADR 0006/0007) para repositórios configuráveis, com interpretação dos estados reais da Fábrica quando presentes e degradação segura para sinais nativos do GitHub (F14) · depende de 5, 6
- **26.** Configuração de projetos/repositórios monitorados e política de atualização e cache no runtime com tratamento de indisponibilidade, rate limit e dados desatualizados (F14, F11, F12) · depende de 25
- **27.** Painel especializado Central de Atenção no carrossel: hierarquia de atenção humana (escalonados, ações externas pendentes, SPECs aguardando aprovação, demandas aguardando informação, PRs prontos para revisão, CI com falha), itens em andamento, concluídos recentemente e links oficiais (F14) · depende de 25, 26

### M7 · Produtividade contextual (F1, F2, F3, F4, F7)
Horizonte planejado (D05), sem itens numerados até a definição e aprovação das regras funcionais detalhadas. Considera conjuntamente a evolução funcional e o refinamento da experiência dos painéis existentes, preservando baixa distração, previsibilidade e controle do usuário:
- Tarefa em Foco vinculada a uma tarefa do kairo ou intenção de foco (F7).
- Informações contextuais dos próximos compromissos no painel Hoje (F1).
- Avaliação de micro-timeline do dia (F1, F3, F4).
- Avaliação de regras contextuais opcionais no carrossel (F2).

### Horizonte futuro
Sem criação de M8 ou M9 neste momento:
- **F13 (Casa / Home Assistant):** adiado até momento oportuno, sem milestone definido (D06).
- **F15 (Finanças):** adiado até que o Ankyra esteja pronto para disponibilizar uma API adequada; integrará exclusivamente com o Ankyra (mesmo princípio arquitetural do kairo, visualização de relance, sem integração direta com bancos/corretoras e sem criar demandas antecipadas no Ankyra).
- **F16 (Voz):** adiado até momento oportuno, sem milestone definido (D07).
- **Capacidades condicionais / oportunidades não comprometidas:** Screen Wake Lock, proteção OLED / Pixel Shift, modo offline completo, ajuste noturno por toque, Sinal de Mesa, webhooks genéricos e monitoramento de sessões locais de agentes.

## Histórico
- 2026-11-23: criação, a partir do levantamento do Focus Dock em `docs/levantamento/` e das decisões D1 a D5.

### Mudanças
| Data | Tipo | F | Motivo | Decisão | Issues |
|---|---|---|---|---|---|
| 2026-11-25 | ajuste | F12 | Na triagem da #10, o usuário respondeu que o layout tem "só uma opção por enquanto" | O layout não ganha preferência nem controle; a #10 guarda tema, cor de ação e painéis | #10 |
| 2026-11-25 | ajuste | F4, F20 | O kairo implementou a conclusão de tarefa pela API (ADR 0020, aceito) e não reabre tarefa. A escrita é só concluir, com escopo "leitura e conclusão" no token | F4 e o fora de escopo passam a dizer só concluir; a conclusão deixa de estar em andamento no kairo | #16 |
| 2026-12-05 | alterar | F1, F2, F3, F4, F6, F7, F8, F9, F10, F11, F12, F13, F14, F15, F16 | Revisão PRD-SKOPIA-002 após RES-SKOPIA-001 e DEL-SKOPIA-001 (D01–D08), incorporando posicionamento autoral/especializado, princípios de UI/UX, planejamento visual nas SPECs e roadmap M5–M7 | aceita: status ativo, M5 (20–24) priorizado, M6 (25–27) condicionado ao encerramento de M5, M7 como horizonte planejado sem numeração, F13/F15/F16 adiados (F15 via Ankyra) | — |
