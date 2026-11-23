# Levantamento do Focus Dock

Engenharia reversa do Focus Dock (`blackboxinovacao-tech/smart-desk-dock-ui`), o painel de mesa que o skopia substitui. Serve de entrada para o `/fabrica:prd`: descreve o que existe hoje, com evidência, para você decidir o que manter, mudar ou cortar. Não é requisito do skopia.

## Fontes

| Fonte | O que responde | Estado |
|---|---|---|
| Código-fonte, commit `460dd40` da `main` (67 commits, de 2026-03-01 a 2026-10-20) | O que está implementado e como | Feito |
| Documentos do repositório (`PRODUCT.md`, `DESIGN.md`, `ARCHITECTURE.md`, `AGENTS.md`, `TODO.md`, planos soltos) | A intenção de quem escreveu | Feito |
| Produção (`dock.blackboxinovacao.com.br`, no mesmo servidor Hetzner do kairo), observada com o REA | O que é usado de fato, as chamadas reais e o que o código não mostra | Feito em 2026-11-23, parcial: sem a sessão logada |

O REA não entra na análise do código: a própria skill dele manda usar as ferramentas comuns quando o código-fonte completo está disponível. O papel dele aqui é o comportamento em execução (ver [execucao.md](execucao.md)).

## Documentos

| Documento | Conteúdo |
|---|---|
| [funcionalidades.md](funcionalidades.md) | Inventário por painel, com evidência (arquivo) e estado |
| [arquitetura-atual.md](arquitetura-atual.md) | Stack, autenticação, dados, rotas, runtime do dock e deploy |
| [problemas.md](problemas.md) | Código morto, duplicações, protótipo que ficou, riscos |
| [execucao.md](execucao.md) | Observação em produção com o REA e lições do piloto |
| [decisoes.md](decisoes.md) | Decisões D1 a D5, já respondidas |
| [reaproveitamento.md](reaproveitamento.md) | Trazer, adaptar e não trazer, a partir das decisões |

## Convenções

- **Evidência:** caminho do arquivo no repositório do Focus Dock, no commit acima.
- **Estado:** `usado` (alcançável pela interface), `parcial` (existe, mas incompleto ou só local), `morto` (nada chama), `a confirmar` (o código não basta; depende da observação em produção).
