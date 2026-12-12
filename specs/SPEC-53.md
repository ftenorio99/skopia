# SPEC-53: Homologação integrada no iPhone 8 (PWA standalone, sessão, rede, ciclo dia/noite e Cabine v2 nas três identidades) e aprovação da substituição do Focus Dock

**Issue:** #53 · **PRD:** base, F1–F12, F17 (item 24 do fatiamento, M7) · **Fonte do escopo:** — · **Classe:** homologacao · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-09

## Contexto
Com o M6 completo (#63 a #72, PRs #74 a #83 na `main`) e o deploy produtivo do M5 (#52), todas as dependências do item 24 estão fechadas. O PRD manda não fechar a #53 "artificialmente": ela só fecha com os critérios de encerramento do M7 comprovados no aparelho de referência (iPhone 8 LCD, PWA na tela inicial) e com a aprovação explícita do Fernando para trocar o Focus Dock.

Quase todo o trabalho é humano e em produção, fora do alcance do agente (`AGENTS.md`, `.fabrica/producao.txt`). O que cabe ao repositório é um roteiro único e verificável, onde cada critério tem um passo, um resultado esperado e um espaço para a evidência, e o registro das ressalvas que as specs do M6 empurraram para cá:

- **SPEC-71 (Windy):** CA17, logo e link do Windy inteiros dentro da moldura nas três identidades (o raio de 24 px do `ambient` pode cortar), e a decisão sobre o escudo de interação (swipe só pela barra de 44 px).
- **SPEC-72 (Login e noturno):** sessão em PWA standalone atrás do proxy reverso, e a leitura do Geist 200 do `ambient` no noturno, no LCD.
- **SPEC-39/40 (Spotify):** ressalva conhecida do volume remoto no iPhone (o iOS não deixa a web controlar o volume do próprio aparelho).
- **SPEC-49 (PWA):** barra de status translúcida, safe areas e persistência do cookie `httpOnly` ao reabrir o app standalone.
- **SPEC-63 a 72:** validação no Safari/WebKit e no aparelho físico, que o e2e (Chromium, ADR 0003) não cobre.

## Objetivo
O Fernando homologa o skopia de produção no iPhone 8 seguindo um roteiro versionado, registra as evidências de cada critério do M7 e decide, por escrito na issue, se o skopia substitui o Focus Dock. Defeitos achados viram issues próprias (`fix`), sem crescer esta.

## Comportamento esperado
A entrega tem duas partes: (A) o roteiro versionado, feito pelo agente; (B) a execução, feita pelo Fernando.

**A. Roteiro `docs/homologacao/m7.md` (novo):**
1. Cabeçalho com o commit/tag homologado (`SKOPIA_TAG`), aparelho e versão do iOS, data de início e de fim da janela de 24 h. Sem hosts nem segredos reais (usa `https://<dominio-skopia>`).
2. **Fase 0, preparação:** deploy da `main` atual pelo runbook (seção 2.2, com backup pré-deploy), checklist pós-deploy (2.3), e o CI verde (`check`, `e2e`, `image`) no commit da tag, que comprova o isolamento de falhas por painel (e2e do `PanelErrorBoundary`, SPEC-50) no código que está em produção.
3. **Fase 1, instalação standalone:** remover o atalho antigo, "Adicionar à Tela de Início" no Safari, abrir pelo ícone; conferir ícone, nome, splash, barra de status, safe areas em paisagem e retrato, e ausência da barra do Safari.
4. **Fase 2, sessão e login:** login real, POST sem credenciais na URL (#59), mensagem de erro com senha errada, limite de tentativas (sem estourar o limite real da conta: 2 erros e um acerto bastam para ver a mensagem), fechar o app pelo seletor e reabrir (sessão persiste), reiniciar o aparelho (sessão persiste), sair e confirmar a volta ao `/login` na identidade escolhida (cookie `skopia-identity`).
5. **Fase 3, matriz visual e de uso:** para cada identidade (`precision`, `ambient`, `cockpit`) e cada um dos sete painéis, em paisagem (e retrato no Hoje e na Agenda), uma linha com: leitura a 60 cm, contraste real no LCD, toque ≥44 px nos indicadores e controles, swipe entre painéis sem setas fixas, nenhuma colisão com engrenagem e avisos, e "bonito o bastante para ficar na mesa" (aprovação estética, sim/não com nota). Trocar de identidade com o timer rodando e a música tocando, e conferir que nada para. Inclui os itens de uso de cada painel (concluir uma tarefa em dois toques, pomodoro com alerta, controles do Spotify e troca de dispositivo, mapa com logo inteiro e swipe pela barra).
6. **Fase 4, rede:** modo avião por 2 min com o app aberto (estados "desatualizado"/"erro" visíveis, cache mostrado), voltar a rede e ver a recuperação sozinha sem recarregar; trocar Wi-Fi por 4G; app em segundo plano por 30 min e volta.
7. **Fase 5, 24 h contínuas:** o aparelho no suporte, na tomada, com o app aberto por pelo menos 24 h cobrindo dia → noite → dia. Anotar a hora de entrada e saída do noturno, se a tela ficou escura sem elementos sobrando, se o runtime pausou (sem rede à toa no noturno) e se tudo voltou de manhã sem tocar. Ao fim, `docker stats` e `docker compose logs --since 24h app` sem erros críticos nem memória perto do limite de 384 MiB.
8. **Fase 6, operação:** teste de restauração do backup num banco temporário (runbook 4.3), conferência dos segredos no cofre externo (runbook 3.2, sem copiá-los para o roteiro) e um rollback de ensaio para a tag anterior e volta (runbook 6, cenário 1), confirmando o `/api/health` e o login a cada troca.
9. **Fase 7, decisão:** lista das ressalvas aceitas, issues abertas por defeito, e a frase de aprovação (ou não) da substituição do Focus Dock, que o Fernando copia como comentário na #53.
10. Cada passo tem uma caixa `- [ ]`, o resultado esperado e um campo "Evidência" (nota curta, ou nome da captura). As capturas ficam fora do repositório; o roteiro só cita o nome delas.

**B. Execução (Fernando):** preenche uma cópia do roteiro (ou a própria issue) e comenta o resultado na #53. Defeito bloqueante → issue `fix` com `agente`, e a fase é repetida depois do deploy da correção. O desligamento físico do Focus Dock acontece só depois da aprovação, e é um passo dele.

**Ajustes pequenos no repositório:**
- `docs/runbook.md`: a seção 2.3 ganha um link para o roteiro, como o caminho para homologar uma release grande.
- `docs/prd.md`: a coluna "Estado efetivo" dos F1–F12 e F17 deixa de dizer "evolução visual em M6" e "Não iniciado" (F17) e passa a "Implementado (M6) · pendente homologação definitiva (M7)", e a tabela de "Mudanças" ganha uma linha. Nenhum item muda de número.

## Telas
nenhuma (Interface: não). A interface é verificada no aparelho, sem mudança de código.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `docs/homologacao/m7.md` existe com as fases 0 a 7 acima, uma caixa por passo, resultado esperado e campo de evidência, e cobre cada um dos 10 critérios de encerramento do M7 no PRD (uma tabela no fim liga cada critério às fases). | manual — leitura no PR |
| CA2 | O roteiro e os ajustes não citam hosts, IPs, e-mails nem literais de `.fabrica/producao.txt`. | automática — `grep` com os literais de `.fabrica/producao.txt` sobre os arquivos do PR, sem achados |
| CA3 | As ressalvas herdadas (SPEC-71 CA17 e escudo, SPEC-72 Geist 200 e sessão standalone, SPEC-39/40 volume, SPEC-49 barra de status e cookie) aparecem como passos com critério de decisão. | manual — leitura no PR |
| CA4 | `docs/prd.md` atualiza só a coluna "Estado efetivo" dos F1–F12 e F17 e acrescenta uma linha em "Mudanças"; `docs/runbook.md` ganha só o link na 2.3. | manual — `git diff` no PR |
| CA5 | `make lint` e `make test` verdes (Prettier sobre os `.md`). | automática — `make lint`, `make test` |
| CA6 | Fases 0 a 6 executadas em produção, no iPhone 8 standalone, com as evidências registradas na #53 e as 24 h contínuas cobrindo dia → noite → dia. | depois do merge — Fernando, no aparelho e no servidor |
| CA7 | Aprovação estética das três identidades nos sete painéis, no aparelho, sim/não por linha. | depois do merge — Fernando |
| CA8 | Comentário do Fernando na #53 aprovando (ou recusando, com motivo) a substituição do Focus Dock; só então a #53 fecha. | depois do merge — Fernando |

## Fora de escopo
- Correção de defeitos achados na homologação: cada um vira issue própria.
- Escudo de interação no Windy, ajuste noturno por toque, pixel shift e níveis de luminosidade: só viram issue se a homologação pedir.
- Automação de testes no iPhone (Appium, WebKit remoto) e testes de carga.
- Desligar o Focus Dock ou mudar o proxy dele: ação do Fernando, depois da aprovação.
- Qualquer comando em produção pelo agente.

## Desenho técnico
**Arquivos e módulos:**
- **Criar `docs/homologacao/m7.md`:** o roteiro, em português, no formato de checklist do GitHub.
- **Alterar `docs/runbook.md`:** um parágrafo com o link na seção 2.3.
- **Alterar `docs/prd.md`:** coluna "Estado efetivo" e linha em "Mudanças".
- **Sem mudança:** `src/`, `e2e/`, `drizzle/`, `deploy/`.

**Dados:** nenhum.

**Interfaces:** nenhuma.

**Decisões:**
- **Roteiro versionado em vez de checklist só na issue:** fica reaproveitável para a próxima homologação grande (M8) e a issue recebe só o resultado. Alternativa descartada: colar o roteiro inteiro no corpo da #53.
- **Isolamento de falhas comprovado pelo CI no commit homologado:** o gatilho de falha (`E2EPanelFault`) só existe sob `E2E_TEST=1`, e ligá-lo em produção seria um risco. O CI verde na tag deployada prova o comportamento do código que está no ar. Alternativa descartada: ligar uma rota de falha em produção.
- **Limite de tentativas sem estourar:** o roteiro verifica a mensagem de erro e o bloqueio já coberto no e2e, sem travar a conta real do único usuário.

**Fontes da documentação:** `docs/prd.md` (M7), `docs/runbook.md`, SPEC-39, 40, 49, 50, 52, 63 a 72 (verificados localmente na `main`).

**ADR:** nenhum.

## Testes
- `make lint` e `make test` (CA5).
- `grep` dos literais de `.fabrica/producao.txt` sobre os arquivos alterados (CA2).
- CA6 a CA8 pelo Fernando, depois do merge.

## Passos de produção
1. Deploy da `main` (com este PR) pelo runbook 2.2, com backup pré-deploy.
2. Execução das fases 1 a 7 do roteiro, no aparelho e no servidor.
3. Comentário de resultado e da decisão na #53.

## Riscos e dúvidas
- **Deploy pendente:** o M6 inteiro entrou na `main` em 2026-12-08/09; se a produção ainda roda a tag do #52, o primeiro deploy do Cabine v2 acontece na fase 0, com migração da preferência de identidade (#63). O backup pré-deploy e o rollback da fase 6 cobrem esse salto.
- **Defeitos no aparelho:** qualquer bloqueante reinicia a janela de 24 h depois da correção; a #53 pode levar alguns dias.
- **Volume do Spotify no iPhone:** ressalva conhecida e aceita desde a #39; o roteiro só confirma que, com o iPhone como dispositivo, o painel mostra "Volume indisponível" sem erro, e que o volume funciona com outro dispositivo (PC).

## Histórico
- 2026-12-09: criação.
