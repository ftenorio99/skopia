# Decisões antes do PRD

O que você precisa decidir para o `/fabrica:prd` do skopia. Cada item tem a recomendação primeiro. Depois das decisões, este arquivo vira o `reaproveitamento.md` (trazer, adaptar, não trazer), no formato do ankyra.

## D1. Agenda e tarefas: de onde vêm

A agenda e as tarefas passam a vir da API v1 do kairo (`/api/v1/eventos`, `/tarefas`, `/listas`, token de API, F20 do kairo).

**Conflito:** o Focus Dock **escreve** tarefas (criar, concluir, voltar para pendente: L13 e a ferramenta de voz `create_task`), e a API do kairo é só de leitura.

| Opção | Consequência |
|---|---|
| **Recomendada:** skopia só lê no MVP; criar e concluir tarefa abre o kairo (link direto) | Sem mudança no kairo; o dock fica fiel ao princípio "olhar de relance" |
| Escrita mínima na API do kairo (concluir e criar tarefa) | Mudança no PRD do kairo (a escrita está fora de escopo lá), com análise de impacto pelo `/fabrica:prd` do kairo |
| Skopia sem tarefas | Perde L13 e parte de L7 e L10 |

## D2. Login

Sem o Google como fonte de dados, o login pelo Google deixa de ter motivo (hoje ele existe para obter o token da agenda).

| Opção | Consequência |
|---|---|
| **Recomendada:** usuário único com e-mail e senha (Better Auth), como o kairo, sem tela de cadastro | Fecha o cadastro aberto; mesmo padrão já testado no kairo |
| Manter o Google como login, com lista de contas permitidas | Mantém a dependência do Google só para entrar |

Consequência para o modelo: com usuário único, o perfil por usuário (L21) e os segredos por usuário (L22) podem virar configuração do servidor, o que simplifica bastante.

## D3. Painéis do MVP

Classifique cada um como obrigatório, desejável ou cortar. Sugestão para começar pequeno, como no kairo:

| Painel | Sugestão | Motivo |
|---|---|---|
| Hoje (L7) | obrigatório | É o centro do produto |
| Agenda (L11) | obrigatório | Troca de fonte para o kairo |
| Tarefas (L13) | obrigatório | Depende de D1 |
| Clima (L9) e modo noturno (L4) | obrigatório | Simples, sem credencial |
| Produtividade (L10) | obrigatório | Sem dependência externa |
| Spotify (L18) | desejável | OAuth próprio e atualização a cada 5 s |
| Casa (L14) | desejável | Depende do Home Assistant acessível a partir do servidor |
| Finanças (L15) | depois | O Paridade Risco está sendo substituído pelo ankyra: esperar a API do ankyra |
| Voz (L8) | depois | Maior e mais caro; 16 ferramentas que dependem dos outros painéis |
| Filmes e músicas no Jellyfin (L16, L17) | cortar ou depois | Mais de 2.200 linhas de interface; player de vídeo num dock de 667 px é discutível |
| Mapa Windy (L19) | desejável | Só um iframe |

## D4. Convivência com o Focus Dock

| Opção | Consequência |
|---|---|
| **Recomendada:** o Focus Dock segue em produção até o skopia cobrir os painéis obrigatórios; depois, troca do domínio e arquivamento do repositório antigo | Sem período sem dock |
| Desligar o Focus Dock antes | Fica sem dock durante a construção |

## D5. Dados do Focus Dock

| Opção | Consequência |
|---|---|
| **Recomendada:** não migrar dados; recriar as preferências à mão no skopia | O que há no banco antigo são preferências e segredos, refeitos em minutos |
| Migrar perfil e segredos | Script de migração para um modelo que vai mudar (D2) |
