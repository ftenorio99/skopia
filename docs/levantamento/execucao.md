# Observação em produção com o REA

Feita em 2026-11-23, com o REA 6.10.1 (plugin do Claude Code), contra `dock.blackboxinovacao.com.br`, autorizado pelo usuário. Só observação: nenhum clique, nenhuma escrita.

## Como foi feita

- Chrome sem interface, com perfil isolado e porta de depuração só em `127.0.0.1`, aberto na página inicial do dock. Esse navegador não tem a sua sessão, então viu só o que um visitante vê: a tela de login e os scripts servidos com ela.
- `analyze_web_bundle` (Evidence `ev_83ec2af3…`) analisou 17 scripts sem falha de parse, mas sem extrair endpoints: o código minificado monta as URLs de um jeito que a análise estática não resolveu, e um dos scripts passou do limite de estados de análise. Resultado parcial, registrado pelo próprio REA.
- Para a pergunta da versão, a confirmação veio da busca de textos dos últimos commits nos 11 scripts da página.

## Respostas

| # | Pergunta | Resposta | Fonte |
|---|---|---|---|
| 6 | A produção é a `main`? | **Sim.** Os scripts servidos têm os textos do último PR com código (#6, player do Jellyfin: "Avançar 10 segundos", "Selecionar legendas"). O PR #7, mais recente, só mexeu no CI | Scripts servidos, 2026-11-23 |
| — | O agente de voz Realtime morto chega à produção? | **Não.** `/api/realtime/session` não aparece nos scripts; `/api/live/session` aparece. O build já descarta o código morto, mas ele segue no repositório | Scripts servidos |
| — | Os eventos de exemplo da agenda chegam à produção? | **Sim.** "In California" está nos scripts servidos | Scripts servidos |
| 7 | O app OAuth do Google está publicado? | **Não, em modo de teste:** só os usuários de teste entram. O cadastro aberto não é risco real hoje | Usuário, 2026-11-23 |
| 8 | O Watchtower ainda atualiza a produção? | **Sim:** todo push na `main` do Focus Dock vai para produção sem portão | Usuário, 2026-11-23 |
| 1–5, 9 | Painéis visíveis, rotação, modo noturno, integrações configuradas, falhas recorrentes, uso da voz | **Não respondidas.** Dependem da sessão logada, e o login é pelo Google | — |

## O que ficou de fora, e se vale buscar

As perguntas 1 a 5 e 9 mudariam pouco agora: as decisões D1 a D5 já definiram o escopo do skopia. Se quiser respondê-las, há dois caminhos:

1. **Você olha:** abra as configurações do dock e veja os painéis, as integrações e os "sinais recentes". Leva dois minutos.
2. **REA com a sua sessão:** você abre um Chrome com porta de depuração local, entra no dock com a sua conta e eu observo com `inspect_web_page` e `observe_web_session`, sem clicar em nada.

## Lições do piloto REA + fábrica

- Com o código-fonte em mãos, o REA não substitui a leitura do código, e a própria skill dele diz isso. Ele serviu para confirmar o que está em produção.
- A análise estática de um bundle minificado de Next.js não extraiu endpoints. Para chamadas reais, o caminho é observar uma sessão logada.
- Num app com login social, observar sem a sessão do usuário mostra só a tela de login. Planejar a observação logada desde o início.
