# Referências Cabine v2

Acervo documental de referência visual e decisória do **Cabine v2**, versionado no repositório conforme a estratégia de preservação e rastreabilidade aprovada no `PRD-SKOPIA-003` (`docs/prd.md`). Destina-se a garantir acesso estável às futuras sessões de `/fabrica:spec`, `/fabrica:implementar` e `/fabrica:revisar`, inclusive em worktrees e ambientes isolados.

> **Aviso de escopo:** os mockups e o `Skopia Design Lab v0.3` são **referências criativas e experimentais**, **nunca código de produção** nem contrato literal. Este pacote não substitui `docs/design.md` (que será atualizado no item 28 do M6).

## Precedência
Segurança e regras de negócio > deliberações aprovadas (`DEL-SKOPIA-002`) > `docs/design.md` (contrato visual vinculante, a atualizar no item 28) > SPECs compatíveis > mockups e Lab. O `PRD-SKOPIA-003` governa escopo e roadmap. **Aprovação estética humana é portão obrigatório** de todas as entregas visuais.

## Inventário
- `RES-SKOPIA-002.md`: relatório de pesquisa visual e UX/UI fornecido pelo operador, com caminhos locais e identificador de sessão removidos; alegações técnicas registradas como resultados reportados, não revalidadas neste arquivamento.
- `DEL-SKOPIA-002.md`: registro reconstruído das deliberações explícitas `D01–D09` aprovadas pelo operador.
- `DESIGN-SKOPIA-002.md`: proposta consolidada de contrato visual do Cabine v2.
- `lab/skopia-design-lab-v03.html`: snapshot congelado e somente leitura do protótipo interativo (dados simulados, referência comportamental — não transplantar para `src/` ou `public/`).
- `mockups/`: 29 arquivos PNG recuperados das três identidades (`ambient/`, `cockpit/`, `precision/`), incluindo alternativas de Agenda e Configurações. Dados fictícios, marca e navegação provisórias; não são contrato literal.
- `capturas/`: 15 capturas comparativas sanitizadas da `RES-SKOPIA-002` — 7 do Skopia (`skopia/004-hoje.png` a `010-windy.png`) e 8 do Focus Dock (`focus-dock/003-carrossel.png`, `011-hoje.png` a `017-tarefas.png`), renomeadas sem domínios de produção e com a faixa de playlists pessoais desfocada em `focus-dock/003-carrossel.png` e `focus-dock/015-spotify.png`.
- `SHA256SUMS`: manifesto de integridade SHA-256 de todos os arquivos deste diretório (`sha256sum -c SHA256SUMS`).

## Lacunas preservadas
- **Clima Ambient:** mockup original indisponível no acervo recuperado; há referência nos mockups dos demais painéis `ambient/` e no `Skopia Design Lab v0.3`.
- **Configurações Cockpit:** não possui captura exclusiva com essa identidade selecionada; as telas de Configurações existentes (`ambient/` e `precision/`) apresentam as três opções.
- **Capturas comparativas sem tela individual:** conforme `RES-SKOPIA-002.md`, **Produtividade (Focus Dock)**, **Modo Noturno** e **Configurações** (bem como viewports desktop/tablet) não possuem capturas individuais comparativas; as comparações correspondentes apoiam-se em código-fonte e exigem validação visual na prototipação/SPEC.
- **Uso das evidências:** não confundir mockups ou capturas históricas com evidências de produção das entregas de M6.

## Isolamento em relação ao build e à produção
- Mantido estritamente em `docs/referencias/cabine-v2/`, fora de `src/` e `public/` (não entra no bundle Next.js nem no runtime).
- Excluído do contexto de build Docker em `.dockerignore` (`docs/referencias`).
- Snapshot HTML congelado (`docs/referencias/cabine-v2/lab/`) excluído da formatação automática em `.prettierignore`.
- Integridade verificável a partir deste diretório com `sha256sum -c SHA256SUMS`.
