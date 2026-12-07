# DESIGN-SKOPIA-002 — Cabine v2

**Data:** 2026-12-07 · **Estado:** proposta consolidada para aprovação e revisão do PRD  
**Produto:** Skopia · **Base da pesquisa:** `888eea0b3dfa1bee29c8cfd7c095d1da143c347f`  
**Referências:** PRD-SKOPIA-002, RES-SKOPIA-002, DEL-SKOPIA-002 D01–D09, PROTO-SKOPIA-001, LAB-SKOPIA-001 v0.3.

## 1. Finalidade e autoridade

Superar o Focus Dock em experiência visual sem regredir segurança, resiliência, acessibilidade e capacidades existentes. Skopia é um instrumento pessoal de mesa, autoral, de leitura de relance (*glanceable, not engaging*), com sete painéis especializados; não é um editor de widgets. O operador aprovou as três identidades e o avanço após o Lab v0.3. Este documento propõe o contrato de design para a próxima revisão do PRD; não autoriza implementação nem substitui SPECs aprovadas. Os mockups são referências criativas; o Lab é um protótipo comportamental, não código produtivo.

**Ordem de precedência proposta:** requisitos de segurança e negócio vigentes > deliberações aprovadas > contrato visual aprovado > SPECs compatíveis > mockups e Lab. Divergências devem ser deliberadas, não resolvidas silenciosamente.

## 2. Identidades e invariantes

| Identidade (ID persistível proposto) | Personalidade | Linguagem |
|---|---|---|
| Precision Instrument (`precision`) | Técnica, industrial | Geometria angular, display robusto, marcas de instrumento, laranja funcional, superfícies carvão |
| Ambient Intelligence (`ambient`) | Contemplativa, imersiva | Display leve, horizonte atmosférico estático, superfícies suaves, pêssego/lavanda |
| Personal Cockpit (`cockpit`) | Editorial, contemporânea | Composição modular, hierarquia clara, azul-marinho e violeta, superfícies discretamente elevadas |

Uma identidade altera apresentação, não permissões, regras, dados, integrações ou significado de estados. Uma marca Skopia comum, uma ordem de navegação, os mesmos controles essenciais e nomes acessíveis. Composição pode variar por identidade apenas quando justificada; evitar três árvores funcionais duplicadas. Sem exigir três versões de cada componente. Não combinar livremente fontes, formas e densidades como um editor de temas; opções adicionais dos mockups não estão aprovadas. Manter suporte ao tema claro e cor de destaque já existentes; a interação entre tema claro/escuro e identidade requer decisão e protótipo. Não remover preferências atuais.

## 3. Tokens — baseline experimental do Lab v0.3

Valores efetivos identificados no CSS do Lab, não paletas finais certificadas. Definir tokens semânticos e testar pares reais de contraste (incluindo superfícies translúcidas). OKLCH é direção de pesquisa, ainda não implementada no Lab; adotar fallback sRGB se necessário para a matriz de navegadores.

| Token semântico | Precision | Ambient | Cockpit |
|---|---|---|---|
| Base de componente | `#0a0a0a` | `#171426` | `#0c101a` |
| Fundo dominante | `#090909` | `#141124` | `#0b0e16` |
| Superfície | `#151515` | `#29243acc` | `#171d2b` |
| Borda | `#444444` | `#6b526b` | `#343c51` |
| Texto principal comum | `#f1f2f8` | `#f1f2f8` | `#f1f2f8` |
| Texto secundário | `#b9b9b9` | `#ddd0e4` | `#bdc5d8` |
| Acento inicial | `#ff9228` | `#f4bfa0` | `#a5a8ff` |
| Raio de superfície | 5px | 24px | 18px |
| Display experimental | Arial Black/Impact/system-ui, 900 | system-ui, 200 | system-ui, 400 |

O fundo Ambient utiliza gradientes estáticos; Precision, textura diagonal discreta; Cockpit, iluminação radial suave. Nenhum fundo deve comprometer leitura. Evitar reproduzir parafusos, brilhos excessivos e decoração sem propósito dos mockups.

**Contrato semântico proposto:** `--canvas`, `--surface`, `--surface-raised`, `--control`, `--border`, `--foreground`, `--muted`, `--accent`, `--on-accent`, `--danger`, `--on-danger`, `--focus`, `--radius-card`, `--radius-control`, `--font-body`, `--font-display`, `--font-mono`. Resolver estados ativos, foco, hover, pressionado, desabilitado, carregando e erro sem depender apenas da cor. Um acento principal por painel; cores de domínio e urgência permitidas com significado. Degraus OKLCH iniciais da pesquisa: L 0,08 / 0,135 / 0,195; validar antes de congelar. Texto normal ≥4,5:1, grande ≥3:1 e componentes relevantes ≥3:1; não assumir conformidade pelos valores brutos.

Escala proposta de espaçamento: 4/8/12/16/24/32px, com exceções responsivas justificadas. Alvos de toque ≥44×44 CSS px, inclusive ícones, pontos e calendário; ícone visível pode ser menor. Display tabular, sem saltos horizontais, rótulos legíveis a distância. Usar clamp e container queries progressivamente, não apenas aumentar tudo em desktop. Allo, Atkinson e mono leve continuam candidatos; validar fontes reais, glifos PT-BR, pesos, licença e carregamento. Não exigir troca da fonte atual sem evidência.

## 4. Shell, navegação e comportamento

Sete painéis: Hoje, Agenda, Tarefas, Clima, Produtividade, Spotify e Windy. Preservar ordem/configuração do produto vigente; ordem experimental do Lab (Hoje, Spotify, Clima, Agenda, Tarefas, Produtividade, Windy) não é nova exigência. Sem setas laterais permanentes em touch; navegação por swipe, indicadores com área de toque e teclado; mouse tem alternativa explícita sem depender só de hover. Reservar espaço para engrenagem e avisos, sem colisões. Preservar safe areas, `inert`/gestão de foco dos painéis invisíveis, `PanelErrorBoundary`, e política de montagem do mapa. Modo retrato não deve ser bloqueado. Sem rolagem horizontal do documento, sem corte de controles; rolagem vertical localizada é aceitável quando necessária à legibilidade. Evitar re-render que descarte foco durante atualização de relógio ou player.

Movimento calmo: somente resposta a ação ou mudança real, transições curtas sugeridas 150–250ms, sem efeitos contínuos decorativos. `prefers-reduced-motion` e modo noturno desabilitam animações não essenciais. Não alterar frequência de polling só para animar UI. Estados carregando, vazio, desatualizado, não configurado, falha, retry e normal são parte do design. Preservar `SourceStatus` e feedback de recuperação; redução de ruído não pode esconder falhas.

## 5. Contrato por painel

| Painel | Composição e critérios visuais | Comportamento a preservar |
|---|---|---|
| Hoje | Relógio dominante, data/fusos/clima legíveis; próximo compromisso e tarefas em área complementar; duas colunas em paisagem, empilhar em retrato. Precision usa instrumento e separadores; Ambient privilegia espaço; Cockpit usa módulos editoriais. | Dados Kairo, clima, relógios e atalhos existentes. Não acrescentar estatísticas ou timer completo automaticamente. |
| Agenda | Calendário mensal com dia selecionado inequívoco, destaque editorial da data e lista de compromissos; marcador por tipo se dados disponíveis. Controle de mês e Hoje sem colisões. | Grade acessível, semana conforme produto, paginação, eventos dia todo/horário, estado vazio. Datas reais corretas, inclusive meses de seis semanas. |
| Tarefas | Contagem de pendências, filtros claros, lista com prazo e urgência legíveis; estado vazio estruturado. | Filtros atuais, conclusão segura em dois toques, erros Kairo, link de criação existente. Sem quadro, metas, categorias ou criação local não aprovados. |
| Clima | Condição atual protagonista, ícones especializados e cinco dias com barras de amplitude em escala comum; números mín/máx explícitos. | Dados Open-Meteo e estados de atualização. Curvas horárias somente se dados já disponíveis e houver ganho; sem inventar métricas. |
| Produtividade | Anel de progresso coerente com tempo, contador tabular, abas Pomodoro/Timer e controles grandes; contexto opcional só após deliberação. | Semântica de tempo e sessão do servidor, TabSuffix, aviso global, recuperação de interrupções. Sem métricas de concentração ou histórico inexistente. |
| Spotify | Capa protagonista, metadados e controles icônicos circulares; progresso vivo coerente com posição real, playlists/dispositivos acessíveis. Ambientação da capa opcional e contida. | OAuth, marca Spotify, Premium, rate-limit, erros e dispositivos; volume conforme capacidade. Seek, fila, favoritos, criação de playlist e analytics não são automaticamente aprovados. |
| Windy | Mapa como protagonista, moldura discreta, zona de navegação preservada. Escudo de interação é candidato de UX a validar. | Embed oficial, atribuição, sandbox, desmontagem fora de foco/noturno/aba oculta, timeout e retry. Não prometer controle de camadas ou mapa customizado sem comprovar API/licença e aprovar escopo. |

### Interfaces transversais

- **Configurações:** seletor de três identidades com miniaturas comparáveis e indicação de seleção acessível. Prévia e confirmação coerentes com persistência existente. Proposta: preferência de identidade por usuário no servidor, valor enumerado validado; migração/default/compatibilidade a deliberar, sem reset de outras preferências. Lab usa `localStorage` apenas para demonstração, com fallback Cockpit; não é decisão de persistência produtiva. Drawer é candidato, manter acesso direto a `/settings` e navegação de teclado.
- **Modo noturno:** fundo preto, relógio dominante, clima/data discretos e saída acessível; reduzir elementos e luminância, não replicar painel Hoje completo. Preservar ciclo configurado e pausa atual. Pixel shift e níveis de luminosidade são propostas condicionadas a requisitos e teste físico, não entrega automática.
- **Login:** identidade coerente, sem sacrificar SSR, feedback, proteção contra envio de credenciais por GET, rate limit e autenticação. Regressão de segurança é bloqueante. Compatibilidade iOS 15 continua adiada.

## 6. Arquitetura e dependências

Separar dados/efeitos e regras de domínio da apresentação. Contratos tipados compartilhados; componentes de domínio (Clock, WeatherSummary, CalendarGrid, TaskList, PlayerControls, TimerDisplay, MapFrame); primitivas de interação (Button, IconButton, Tabs, Slider, Dialog, Status, EmptyState). Nomes ilustrativos, não estrutura de arquivos mandatória. Tokens via atributo de identidade e CSS variables; variantes de composição somente onde tokens não bastam. Garantir estado funcional preservado ao trocar identidade, sem reiniciar sessão, timer ou reprodução.

| Candidata da RES-SKOPIA-002 | Uso condicionado |
|---|---|
| Base UI | Primitivas efetivamente necessárias e acessíveis |
| Phosphor Icons | Iconografia consistente e importação seletiva |
| Meteocons | Ícones meteorológicos estáticos |
| NumberFlow | Transições numéricas opcionais com redução de movimento |
| Allo / Atkinson / mono leve | Comparação de tipografia |
| TanStack Charts / ZTD Charts | Somente se SVG/CSS simples não bastar |
| IslandCN / Ding | Referência para aviso compacto; sem adoção automática |

Nenhuma biblioteca aprovada definitivamente. SPEC deverá verificar pacote/versão oficial, licença, manutenção, compatibilidade com stack e navegadores, SSR/hidratação, tamanho de bundle medido e acessibilidade; justificar custo frente à solução nativa. Não instalar coleções inteiras nem copiar código sem licença. Não transformar Lab HTML em aplicação paralela.

## 7. Critérios de aceitação e evidências

Proposta de gate visual por SPEC, com dados equivalentes entre identidades e estados. Avaliar 667×375, 844×390, 390×844 e 1280×800, mais tamanhos intermediários; incluir Safari/WebKit e dispositivo físico antes da substituição. Para sete painéis × três identidades × quatro tamanhos: 84 combinações básicas, além de configurações, login, modo noturno, estados vazios/erro, textos longos, mês de seis semanas e tema claro. Capturar imagens com nome de painel, identidade, viewport, estado e commit. Comparar com mockups e Focus Dock sob mesmas condições. Testar ausência de corte/colisão, alvos 44px, contraste, teclado/foco, gestos, reduced motion, atualização sem perda de estado e segurança do login. Medir bundle e desempenho contra baseline real, sem inventar orçamento: SPEC define limites após medir. Aprovação estética é humana, não inferida por screenshot diff ou CI verde.

**Evidência histórica relatada do Lab v0.3:** 81/84 combinações sem excedente; Agenda nas três identidades em 667×375 com 8–9px de rolagem vertical, preservando altura de alvos. Isso não prova largura mínima dos alvos, contraste, Safari ou fidelidade. A leitura do HTML nesta consolidação confirma protótipo com dados fictícios, CSS hex/sRGB e fontes de sistema; mapa SVG ilustrativo, player simulado, timer local, calendário de demonstração dezembro/2026, preferências locais. Não foram repetidos testes de navegador nesta etapa. Ações do Lab não equivalem a integrações reais. Mockups incluem inconsistências de calendário, marca, navegação e funcionalidades extras: usar como inspiração, não contrato literal.

## 8. Sequência proposta para formalização na Fábrica

1. Aprovar este contrato e registrar D09 na deliberação; preservar pesquisa, mockups e Lab como referências rastreáveis.
2. `/fabrica:prd`: revisão estratégica PRD-SKOPIA-003, explicitar identidades, invariantes e não objetivos; propor milestone visual antes de M6 sem fechar #53 artificialmente.
3. `/fabrica:backlog`: fatiar dependências após aprovação do PRD; não abrir issues nesta consolidação.
4. Fundações (tokens, shell, preferências e componentes); prototipar tipografia/OKLCH/tema claro antes de congelar. Manter entregas compatíveis com produção.
5. Hoje e Spotify como primeiras SPECs de painel; depois Clima e Produtividade; Agenda, Tarefas, Windy e transversais conforme dependências. Cada SPEC inclui as três identidades e critérios de regressão.
6. Revisão independente, CI, evidência visual e aceite humano por entrega. Homologação integrada #53 ajustada via processo formal se necessário; manter Focus Dock ativo até aprovação explícita de substituição. M6 permanece adiado conforme D08.

## 9. Pendências de decisão

- Tipografia final e paletas OKLCH, variante clara das três identidades, estratégia de default/migração e relação com acento personalizado.
- Limites de densidade/composição por tamanho e critérios físicos de contraste e luminosidade.
- Intensidade de ambientação no Spotify, viabilidade de seek/slider/miniaturas pelas capacidades atuais; camada/gestos Windy; aviso compacto de produtividade.
- Seleção de dependências, orçamento de desempenho e matriz de suporte de navegadores (iOS 15 não bloqueante neste momento).
- Aprovação do documento, localização no repositório e atualização formal de PRD/backlog. Não modificar produção, Git ou issues sem fluxo autorizado.

**Fontes consultadas nesta consolidação:** relatório RES-SKOPIA-002 fornecido pelo operador (07/12/2026), deliberações aprovadas na conversa, HTML `skopia-design-lab-v03.html` inspecionado diretamente. Não houve nova verificação externa das bibliotecas, auditoria de código produtivo ou reexecução dos testes relatados.
