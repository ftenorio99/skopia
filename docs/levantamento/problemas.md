# Problemas encontrados no Focus Dock

O que não deve ser reproduzido no skopia. Cada item tem evidência no repositório do Focus Dock.

## Código morto

| O quê | Evidência | Observação |
|---|---|---|
| Segundo agente de voz inteiro (OpenAI Realtime) | `hooks/use-realtime-agent.ts`, `hooks/realtime-tools.ts`, `lib/realtime-agent.ts`, `app/api/realtime/session/route.ts` | Nenhum componente importa o hook. O agente em uso é o OpenAI Live (`use-live-agent`). As 16 ferramentas estão escritas duas vezes |
| Hook de pomodoro | `hooks/use-pomodoro.ts` | Substituído pela sessão sincronizada no servidor |
| Barra do Spotify | `components/spotify-bar.tsx` | Substituída pelo painel expandido |
| 45 dos 58 componentes do shadcn/ui | `components/ui/` (accordion, sidebar, chart, carousel, form, table e outros) | Copiados de uma vez e nunca usados |
| Imagens de exemplo | `public/placeholder*.{png,svg,jpg}` | Sobras do gerador de projeto |

## Protótipo que ficou na interface

- **Agenda com eventos de exemplo e edição falsa:** o estado inicial da agenda traz eventos fixos ("In California", "Morning Meeting") e a interface deixa criar, editar, remover e concluir eventos, mas só na memória do navegador: nada vai para o Google e tudo some ao recarregar (`components/agenda.tsx`). O escopo do Google é só de leitura.

## Duas fontes de verdade para as preferências

As preferências ficam no banco (`user_profiles`) e também no `localStorage`, com chaves próprias e chaves "legadas" lidas como alternativa: calendários escolhidos (`lib/calendar-settings.ts`), modo noturno (`lib/dock-settings.ts`), aparência (`lib/dock-theme.ts`) e sessão do pomodoro (`lib/pomodoro-session.ts`). Eventos do navegador (`focus-dock-*-settings`) avisam os componentes da mudança. Resultado: um dispositivo pode mostrar uma configuração diferente da salva no servidor.

## Componentes grandes demais

`settings-panel.tsx` (1.521 linhas), `jellyfin-panel.tsx` (1.241), `jellyfin-music-panel.tsx` (976), `productivity-hub.tsx` (878), `tasks-panel.tsx` (764) e `agenda.tsx` (706) misturam busca de dados, estado e interface. Nenhum tem teste.

## Riscos

| Risco | Evidência | Por que importa |
|---|---|---|
| Cadastro aberto | `lib/auth.ts` sem lista de contas nem bloqueio de cadastro | Qualquer conta Google aceita pelo app OAuth cria usuário em produção. Hoje o app OAuth está em modo de teste (só usuários de teste entram), então o risco não é real; vira real se o app for publicado |
| Chave de cifra com recuo para o segredo da sessão | `lib/crypto.ts` usa `BETTER_AUTH_SECRET` se `APP_ENCRYPTION_KEY` faltar | Trocar o segredo da sessão inutiliza os segredos guardados, sem aviso |
| Deploy contínuo sem portão | `deploy/README.md` (Watchtower na tag `:main`) | Confirmado em 2026-11-23: todo push na `main` do Focus Dock vai para produção sem confirmação. Não fazer push nele durante a convivência sem querer publicar |
| Login e dados presos ao Google | `lib/auth.ts`, `lib/google-oauth.ts` | O token do login é o mesmo que lê a agenda e escreve tarefas: trocar a fonte de dados obriga a trocar o login |
| Regras de agente divergentes | `AGENTS.md` e `CLAUDE.md` com conteúdo diferente | Agentes diferentes recebem instruções diferentes |
| Testes só em `lib/` | 20 arquivos de teste | A interface, onde está a maior parte do código, não tem teste |
