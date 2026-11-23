# Observação em produção com o REA

**Estado:** pendente. O REA (plugin `rea@rea` 6.10.1) foi instalado em 2026-11-22 e as ferramentas dele só aparecem depois de reiniciar o Claude Code.

## Escopo combinado

- Alvo: `dock.blackboxinovacao.com.br`, autorizado pelo usuário em 2026-11-22.
- Captura passiva (só observa) da sessão do usuário no navegador. Nenhum cenário que escreva: tocar música, acionar dispositivo, criar ou concluir tarefa.
- Nenhum segredo copiado para o repositório. A evidência guardada aqui é o resumo, sem cabeçalhos, cookies ou corpos com dado pessoal.

## Perguntas que o código não responde

1. Quais painéis estão visíveis, em que ordem, e qual é o inicial? (perfil salvo, L2)
2. A rotação automática e o modo noturno estão ligados? Em que horário? (L3, L4)
3. Quais integrações estão configuradas de fato: Spotify, Home Assistant, Jellyfin, Paridade Risco, OpenAI? (L22)
4. As chamadas e os intervalos reais batem com `lib/dock-runtime.ts`? Há fonte com erro constante?
5. Os "sinais recentes" das configurações mostram falhas recorrentes? (L24)
6. A imagem em produção é a da `main` (`460dd40`)? Comparar a versão servida com o build da `main`.
7. O app OAuth do Google está em modo de teste (só usuários de teste) ou publicado? Isso define se o cadastro aberto é um risco real.
8. O Watchtower ainda atualiza a produção a cada push na `main`?
9. O agente de voz é usado? Quais ferramentas ele chama?

As perguntas 7 e 8 podem ser respondidas por você mais rápido (console do Google Cloud e `docker ps` no servidor) do que pela captura.
