# SPEC-63: Fundações do Cabine v2: atualização de `docs/design.md`, tokens semânticos das três identidades (`precision`, `ambient`, `cockpit`), validação de tipografia/OKLCH/tema claro e preferência enumerada de identidade no servidor

**Issue:** #63 · **PRD:** F17, F12 (item 28 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** rascunho · **Atualizada em:** 2026-12-07

## Contexto
O M6 do PRD leva o skopia ao **Cabine v2**, com três identidades visuais que o usuário escolhe: Precision Instrument (`precision`), Ambient Intelligence (`ambient`) e Personal Cockpit (`cockpit`). Elas são governadas por tokens semânticos e compartilham o mesmo núcleo funcional (F17, DEL-SKOPIA-002 D09). Esta issue é a fundação do M6. Ela não redesenha nenhuma tela: cria o contrato visual, os tokens, as fontes e a preferência no servidor que as #64 a #72 vão adotar, uma tela por vez. O operador decidiu na triagem que a #63 não muda o visual das telas atuais, que cada identidade tem o próprio acento com a opção "Cor da identidade" sem resetar preferências, que existem seis paletas (três identidades × claro/escuro), que `cockpit` é o padrão e que a spec deve fundamentar a diferenciação tipográfica. As referências estão em `docs/referencias/cabine-v2/` (DESIGN-SKOPIA-002, RES-SKOPIA-002, mockups e Lab v0.3).

## Objetivo
O skopia passa a ter as seis paletas e a tipografia do Cabine v2 definidas no `docs/design.md`, aplicáveis por `data-identity`, com contraste verificado por teste. A preferência de identidade fica guardada e validada no servidor, e há uma página de amostra para a aprovação estética. Nenhuma tela atual muda de aparência.

## Comportamento esperado

### Preferência de identidade (servidor)
| Situação na `user_preferences` | Identidade resolvida | Alerta |
|---|---|---|
| Sem linha, ou coluna `identity` nula | `cockpit` | não |
| `precision`, `ambient` ou `cockpit` | o próprio valor | não |
| Qualquer outro texto (ex.: `neon`, `""`, `Cockpit`) | `cockpit` | sim: linha "Identidade visual" no alerta de preferência inválida, dizendo que vale o padrão "Personal Cockpit" |

- A comparação é exata: maiúsculas, espaços e texto vazio são valores desconhecidos.
- Salvar `/settings` não altera a coluna `identity`, porque o formulário não tem esse campo. O seletor entra na #64.

### Cor de ação × identidade
O Cabine v1 continua igual: o `data-accent` do `<html>` e os tokens `--accent`/`--ring` seguem a regra de hoje (SPEC-10). Para o v2, o servidor resolve também uma **escolha de acento**:

| `accent` guardado | `data-accent` (v1, como hoje) | `data-accent-choice` (v2) | Alerta |
|---|---|---|---|
| nulo ou sem linha | `green` | `identity` | não |
| `identity` (novo valor aceito) | `green` | `identity` | não |
| `green`, `blue`, `amber`, `violet` ou `cyan` | a cor | a cor | não |
| qualquer outro texto | `green` | `identity` | sim, como hoje ("Cor de ação", padrão "Verde") |

- No v2, `identity` aplica o acento da identidade: o laranja do `precision`, o pêssego do `ambient` e a lavanda do `cockpit`, cada um na variante do tema. Uma cor explícita aplica a versão dela para aquela paleta.
- Em `/settings`, a lista continua com as cinco cores, sem "Cor da identidade" (opção da #64). Com `accent` nulo ou `identity`, a opção marcada é "Verde", como hoje acontece com o nulo. O formulário continua aceitando só as cinco cores.

### Tokens e fontes do Cabine v2
- O `src/app/globals.css` ganha, para cada identidade e tema, um bloco `[data-identity="<id>"].dark` / `[data-identity="<id>"].light` com os tokens `--v2-*` da tabela do "Desenho técnico", em `oklch()`. O `@theme inline` os expõe como utilitários `v2-*` do Tailwind (ex.: `bg-v2-canvas`).
- O `<html>` passa a levar `data-identity` e `data-accent-choice`. Nenhum componente atual usa `--v2-*`, então nada muda na tela.
- Cada identidade tem uma fonte display própria, e o texto continua em Atkinson Hyperlegible Next nas três (tabela de tipografia no "Desenho técnico"). As fontes display só são carregadas na página de amostra.

### Página de amostra `/cabine-v2`
- É uma rota autenticada, protegida pelo `src/proxy.ts` como qualquer rota nova, sem link na navegação nem em `/settings`. Quem a abre digita o endereço.
- Mostra as seis combinações lado a lado (três identidades × escuro/claro). Cada amostra declara `data-identity`, a classe de tema e o `data-accent-choice` do usuário, para resolver a própria paleta independentemente do tema do `<html>`.
- Em cada amostra:
  - nome da identidade e do tema;
  - escada de superfícies;
  - as amostras de cor com o nome do token e o valor `oklch()`;
  - o espécime tipográfico: display com relógio `10:46`, temperatura `23°` e timer `25:00`; título; corpo com o texto PT-BR "Ação, coração, pão, maçã, você, à vista, pinguim, açaí — 0123456789"; rótulo em maiúsculas; números mono;
  - botão primário, texto em destaque, texto de erro e um botão com o anel de foco visível.
- Não tem animação nem ação além de focar o botão de exemplo.

## Telas
### cabine-v2
**Rota:** /cabine-v2

**O que aparece:**
- Título de tela "Cabine v2 · amostra" e uma linha de ajuda: "Referência das identidades visuais. As telas do app ainda usam o Cabine atual."
- Seis amostras, em grade de 3 colunas × 2 linhas a partir de 1024 px de largura (escuro em cima, claro embaixo; Precision, Ambient e Cockpit da esquerda para a direita) e em coluna única abaixo disso. A página rola na vertical.
- Cada amostra é um cartão com o fundo `--v2-canvas` da paleta e:
  - o cabeçalho "Precision Instrument · Escuro" (e assim por diante);
  - a escada `--v2-canvas` → `--v2-surface` → `--v2-surface-raised` → `--v2-control`;
  - uma grade de amostras de cor, cada uma com o nome do token e o valor `oklch()` em mono;
  - o espécime tipográfico descrito em "Comportamento esperado";
  - o botão primário "Iniciar" (`--v2-accent` / `--v2-on-accent`), o texto "Em foco" em `--v2-accent`, o texto "Falha ao atualizar" em `--v2-danger` e o botão "Exemplo de foco".
- Fora das amostras, a página usa os tokens v2 da identidade e do tema do próprio usuário (do `<html>`).

**Ações:**
- Tab até "Exemplo de foco" → o anel de foco em `--v2-focus` aparece, com 3 px e afastamento de 2 px.
- Nenhuma outra ação: os botões de exemplo não fazem nada (`type="button"`, sem handler).

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | usuário de teste sem preferências (`clearPreferences`): identidade `cockpit`, acento `identity`, tema escuro | sim |
| cor-de-acao | preferência `accent = 'blue'` | sim |
| tema-claro | preferência `theme = 'light'` | sim |

**Referência:** `docs/referencias/cabine-v2/mockups/` (precision, ambient e cockpit) e `docs/referencias/cabine-v2/lab/skopia-design-lab-v03.html`, como inspiração, não como contrato literal.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | A tabela `user_preferences` ganha a coluna `identity` (`text`, nulável, sem default, enum ou check), numa migração nova em `drizzle/` que só acrescenta essa coluna, sem alterar dados nem outras colunas. | db — `src/lib/preferences/store.db.test.ts` lê e grava `identity`. Manual: ler o SQL da migração. |
| CA2 | `parsePreferences` resolve a identidade: sem linha ou nula → `cockpit` sem alerta; `precision`, `ambient`, `cockpit` → o próprio valor; `neon`, `""`, `Cockpit` e `" cockpit"` → `cockpit` com `"identity"` em `invalid`. | unitário — `src/lib/preferences/parse.test.ts` |
| CA3 | Com `identity` inválida, o alerta de preferência inválida mostra a linha "Identidade visual", dizendo que vale o padrão "Personal Cockpit", sem mostrar o valor guardado. | unitário — `src/app/preferences-alert.test.tsx` |
| CA4 | `parsePreferences` resolve a cor de ação conforme a tabela "Cor de ação × identidade": `accent` (v1) segue a regra de hoje, com `identity` → `green` sem alerta, e `accentChoice` (v2) dá `identity` para nulo, `identity` e valor desconhecido, e a própria cor para as cinco cores. Valor desconhecido continua gerando `"accent"` em `invalid`. | unitário — `src/lib/preferences/parse.test.ts` |
| CA5 | `parsePreferencesForm` continua aceitando só as cinco cores: `accent=identity` no envio é recusado com "a cor de ação escolhida é inválida". Com `accent` guardado nulo ou `identity`, `/settings` mostra as cinco opções, sem "Cor da identidade", com "Verde" marcado. | unitário — `src/lib/preferences/parse.test.ts` e `src/app/settings/settings-form.test.tsx` (ou `page.test.tsx`) |
| CA6 | Salvar as preferências de `/settings` preserva a `identity` guardada: com a linha em `identity = 'ambient'`, `saveUserPreferences` com o valor do formulário mantém `ambient`. Sem linha, a gravação cria a linha com `identity` nula. | db — `src/lib/preferences/store.db.test.ts` |
| CA7 | O `<html>` renderizado pelo layout tem `data-identity` igual à identidade resolvida e `data-accent-choice` igual à escolha de acento resolvida, e mantém `data-accent` e a classe de tema como hoje. | unitário — `src/app/layout.test.tsx` |
| CA8 | As telas atuais não mudam. Em `/`, `/settings` e `/login`, os valores computados de `--background`, `--foreground`, `--card`, `--muted`, `--muted-foreground`, `--accent`, `--ring`, `--border` e `--destructive` no `<html>`, e o `background-color` do `body`, são os de hoje (tabela de cores do `docs/design.md`), para cada combinação de identidade (`precision`, `ambient`, `cockpit`) × `accent` (nulo, `identity`, `blue`) × tema (escuro, claro; `/login` só no escuro). Os e2e existentes continuam passando sem alteração nas expectativas. | e2e — `e2e/cabine-v2.spec.ts`, mais `make e2e` completo |
| CA9 | Nenhum arquivo em `src/` usa token `--v2-*` nem utilitário `v2-*` do Tailwind, exceto `src/app/globals.css`, os arquivos de `src/app/cabine-v2/` e `src/lib/cabine-v2/`. | unitário — `src/app/globals.test.ts` varre `src/` |
| CA10 | O `globals.css` define, nos seis blocos `[data-identity="<id>"].dark|.light`, todos os tokens do contrato (tabela do "Desenho técnico"). Toda cor está em `oklch()`, e todo bloco `[data-accent-choice="<cor>"]` existe para as cinco cores × seis paletas. | unitário — `src/app/globals.test.ts` |
| CA11 | Contraste das seis paletas, calculado de `oklch()` para sRGB pela fórmula da WCAG 2.x, com o limite inclusivo (4,5:1 passa). `--v2-foreground` e `--v2-muted` têm ≥ 4,5:1 sobre `--v2-canvas`, `--v2-surface`, `--v2-surface-raised` e `--v2-control`; `--v2-accent` e `--v2-danger`, ≥ 4,5:1 sobre `--v2-canvas` e `--v2-surface`; `--v2-on-accent` sobre `--v2-accent` e `--v2-on-danger` sobre `--v2-danger`, ≥ 4,5:1; `--v2-focus`, ≥ 3:1 sobre `--v2-canvas` e `--v2-surface`. Superfície com alfa (ex.: `--v2-surface` do `ambient`) é composta sobre `--v2-canvas` antes do cálculo. | unitário — `src/app/globals.test.ts` (conversão e fórmula em `src/lib/cabine-v2/contrast.ts`, com teste próprio contra pares conhecidos: `#000`/`#fff` = 21:1 e `#767676`/`#fff` ≈ 4,54:1) |
| CA12 | As mesmas regras de `--v2-accent`, `--v2-on-accent` e `--v2-focus` do CA11 valem para cada uma das cinco cores explícitas em cada uma das seis paletas. | unitário — `src/app/globals.test.ts` |
| CA13 | No navegador, uma amostra de `/cabine-v2` resolve o `--v2-accent` pela escolha: com `accent` nulo ou `identity`, é o acento da identidade da amostra; com `blue`, é o valor do bloco `[data-accent-choice="blue"]` daquela paleta. Uma amostra `.light` dentro de um `<html class="dark">` usa a paleta clara. | e2e — `e2e/cabine-v2.spec.ts` (estilo computado) |
| CA14 | Em `/cabine-v2`, o display de cada amostra usa a fonte da identidade (JetBrains Mono no `precision`, pelo plano B tipográfico; Geist no `ambient`, Newsreader no `cockpit`, conferido pelo `font-family` computado com o nome gerado pelo `next/font`), com o peso da tabela de tipografia. O corpo usa Atkinson Hyperlegible Next nas três. | e2e — `e2e/cabine-v2.spec.ts` |
| CA15 | Números display não pulam: em cada uma das três fontes display, com `tabular-nums`, as larguras renderizadas de `00:00` e `11:11` diferem no máximo 0,5 px. | e2e — `e2e/cabine-v2.spec.ts` |
| CA16 | As fontes display não chegam às rotas atuais: o HTML e as folhas de estilo de `/`, `/settings` e `/login` não citam JetBrains Mono, Geist nem Newsreader. | e2e — `e2e/cabine-v2.spec.ts` |
| CA17 | Sem sessão, `GET /cabine-v2` redireciona para `/login`. | e2e — `e2e/cabine-v2.spec.ts` |
| CA18 | `/cabine-v2` mostra as seis amostras com os cabeçalhos "Precision Instrument · Escuro", "Ambient Intelligence · Escuro", "Personal Cockpit · Escuro" e os três "· Claro", cada uma com o espécime tipográfico, as amostras de cor (nome + `oklch()`) e os quatro elementos de estado. Focar "Exemplo de foco" pelo teclado mostra o `outline` de 3 px na cor `--v2-focus`. Nem `/` nem `/settings` têm link para `/cabine-v2`. | e2e — `e2e/cabine-v2.spec.ts`; capturas em `e2e/telas/cabine-v2.spec.ts` (`make screenshots`) |
| CA19 | `/cabine-v2` não tem rolagem horizontal do documento (`scrollWidth ≤ clientWidth`) em 667×375, 844×390, 390×844 e 1280×800. | e2e — `e2e/cabine-v2.spec.ts` |
| CA20 | O `docs/design.md` ganha a seção "Cabine v2 (fundações)", sem reformatar o resto. A seção traz: as três identidades e os invariantes (F17); a tabela dos tokens `--v2-*` das seis paletas com o valor `oklch()` e o contraste de cada par do CA11; a regra de cor de ação × identidade; a tipografia por identidade com, para cada fonte, origem (`next/font/google`), licença conferida na página da Google Fonts, pesos, subconjunto, verificação dos glifos PT-BR e tamanho medido dos `.woff2` no build; o piso de navegadores e a ausência de fallback sRGB; a regra de adoção progressiva (telas v1 seguem as seções atuais até a issue delas migrar); a rota `/cabine-v2`. Entra também a linha no "Histórico". | manual — leitura do `docs/design.md` no PR, conferindo cada item da lista |
| CA21 | O usuário aprova a estética das seis paletas e da tipografia pelas capturas de `cabine-v2` no PR. | manual — aprovação do usuário no PR (portão estético do PRD); ajustes de valor voltam aos CA10–CA12 e ao CA20 |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — a página não lê nem altera registro com dono além das preferências da própria sessão; entrada vazia ou inválida — a página não recebe dado digitado (o valor inválido guardado no banco está coberto pelo CA2 e pelo CA4, por teste unitário); duplo envio — a página não grava nada; abuso de limite — a página não tem regra com limite de tamanho, quantidade ou frequência.

## Fora de escopo
- Aplicar os tokens v2 a qualquer tela existente (carrossel, painéis, `/settings`, `/login`, modo noturno): fica para as #64 a #72, conforme a decisão do operador.
- O seletor de identidades e a opção "Cor da identidade" em `/settings`, a gravação da identidade pela interface e a prévia com miniaturas (#64).
- Fundos atmosféricos por identidade (gradiente do `ambient`, textura do `precision`, iluminação do `cockpit`), shell, header, indicadores e movimento (#64).
- Ícones (Phosphor, Meteocons), Base UI, NumberFlow e bibliotecas de gráfico: cada uma entra na issue que precisar dela, com a verificação do PRD.
- Modo noturno v2 e tokens de baixo brilho (#72).
- Remover os tokens v1 (uma `refactor` depois que a última tela migrar, ADR 0008).
- Validação no iPhone 8 físico e no Safari real (homologação do M7, #53). Aqui o e2e roda no Chromium (ADR 0003).
- Otimização do peso e do carregamento das fontes display, como a Newsreader com peso fixo ou hospedada no repositório, e `preload: false` para as fontes das identidades inativas quando elas forem para o layout raiz. Fica para a #64, por decisão do operador.

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts` (alterado): coluna `identity: text("identity")` em `userPreferences`, com comentário apontando a validação em `src/lib/preferences/`.
- `drizzle/0008_<nome>.sql` e `drizzle/meta/` (novos, gerados por `make db-generate`): `ALTER TABLE "user_preferences" ADD COLUMN "identity" text;`.
- `src/lib/preferences/options.ts` (alterado): `IDENTITIES` (`precision` "Precision Instrument", `ambient` "Ambient Intelligence", `cockpit` "Personal Cockpit"), `type Identity`, `DEFAULT_IDENTITY = "cockpit"`, `isIdentity()`; `IDENTITY_ACCENT = "identity"`, `type AccentChoice = Accent | "identity"` e `isStoredAccent()` (cinco cores + `identity`). `ACCENTS`, `DEFAULT_ACCENT` e `isAccent()` ficam como estão (opções da interface e do formulário).
- `src/lib/preferences/parse.ts` (alterado): `PreferencesRow.identity?: string | null`; `Preferences` ganha `identity: Identity` e `accentChoice: AccentChoice`; `InvalidField` ganha `"identity"`; `PreferencesValue` deixa de incluir `identity` e `accentChoice` (é o que o formulário grava). `parsePreferencesForm` não muda de regra.
- `src/lib/preferences/store.ts` (alterado): `getUserPreferences` seleciona `identity`. `saveUserPreferences` continua sem gravar `identity`: o `set` do `on conflict` não toca a coluna, e o `insert` a deixa nula.
- `src/app/preferences-alert.tsx` (alterado): entrada `identity: { name: "Identidade visual", fallback: "Personal Cockpit" }` em `FIELDS`.
- `src/app/settings/page.tsx` (sem mudança esperada): continua passando `preferences.accent` (v1), que já resolve `identity` → `green`.
- `src/app/layout.tsx` (alterado): `data-identity={identity}` e `data-accent-choice={accentChoice}` no `<html>`, ao lado de `data-accent` e da classe de tema, que não mudam.
- `src/app/globals.css` (alterado): seis blocos de paleta, os blocos `[data-accent-choice="<cor>"]` por paleta e os mapeamentos `--color-v2-*`, `--radius-v2-*` e `--font-v2-*` no `@theme inline`. Os blocos v1 não mudam.
- `src/lib/cabine-v2/fonts.ts` (novo): as três fontes display pelo `next/font/google`, com `variable` (`--font-v2-precision`, `--font-v2-ambient`, `--font-v2-cockpit`), `subsets: ["latin"]` e `display: "swap"`. Importado só por `src/app/cabine-v2/page.tsx`.
- `src/lib/cabine-v2/contrast.ts` (novo): `parseOklch()`, conversão OKLCH → sRGB (com recorte de gama), composição de alfa sobre um fundo e `contrastRatio()` da WCAG 2.x. Funções puras, usadas pelo teste do CSS e pela página de amostra (para mostrar o contraste ao lado de cada par, se a implementação quiser).
- `src/app/cabine-v2/page.tsx` (novo): Server Component da amostra. Chama `requireSession()` como as páginas protegidas, lê as preferências por `getCurrentPreferences()` e aplica as classes de `fonts.ts` no contêiner. Os tokens exibidos (nome e valor) saem de uma lista em `src/lib/cabine-v2/tokens.ts` (novo), que o teste do CA10 confere contra o `globals.css`. A lista não é uma segunda fonte de valores: o teste falha se divergir.
- Testes: `src/lib/preferences/parse.test.ts`, `src/lib/preferences/store.db.test.ts`, `src/app/preferences-alert.test.tsx`, `src/app/settings/settings-form.test.tsx`, `src/app/layout.test.tsx`, `src/app/globals.test.ts`, `src/lib/cabine-v2/contrast.test.ts` (novo), `e2e/cabine-v2.spec.ts` (novo), `e2e/telas/cabine-v2.spec.ts` (novo, alimenta o `make screenshots`) e `e2e/db.ts` (o `setPreferences` aceita `identity`).
- `docs/design.md` (alterado): seção "Cabine v2 (fundações)" e histórico (CA20).
- Empacotamento: nada novo em `public/`. As fontes do `next/font` vão para `.next/static/media` e já entram na saída `standalone` copiada pelo `Dockerfile`, como as Atkinson. O build baixa as fontes da Google Fonts, como já faz hoje.

**Dados:** uma coluna nulável `identity text` em `user_preferences` (ADR 0005), sem default nem migração de dados. O valor `identity` passa a ser aceito na coluna `accent` existente, sem migração.

**Interfaces:**
- `parsePreferences(row, defaultPanels): Preferences`, agora com `identity` e `accentChoice`.
- `<html data-identity="precision|ambient|cockpit" data-accent-choice="identity|green|blue|amber|violet|cyan" data-accent="…" class="dark|light …">`.
- Rota `GET /cabine-v2` (página autenticada, sem API).

**Contrato de tokens v2** (cada um nos seis blocos de paleta):

| Token | Papel |
|---|---|
| `--v2-canvas` | fundo dominante da tela (sólido) |
| `--v2-surface` | cartão/módulo (pode ter alfa no `ambient`) |
| `--v2-surface-raised` | camada acima do cartão |
| `--v2-control` | fundo de controle (botão secundário, aba, campo) |
| `--v2-border` | fio decorativo; não é o único meio de identificar um controle |
| `--v2-foreground` | texto principal |
| `--v2-muted` | texto secundário, rótulos |
| `--v2-accent` | acento da identidade (sobrescrito por `data-accent-choice`) |
| `--v2-on-accent` | texto sobre o acento |
| `--v2-danger` / `--v2-on-danger` | erro e texto sobre erro |
| `--v2-focus` | anel de foco (segue o acento resolvido) |
| `--v2-radius-card` / `--v2-radius-control` | raio de cartão / de controle |
| `--v2-font-display` | família display da identidade (`var(--font-v2-<id>)`, com fallback de sistema) |
| `--v2-display-weight` / `--v2-display-tracking` | peso e espaçamento do display |

Pontos de partida dos valores escuros: a tabela do DESIGN-SKOPIA-002 §3 (Lab v0.3), convertida para `oklch()`, com a escada de luminância da RES-SKOPIA-002 (L ≈ 0,08 / 0,135 / 0,195 para canvas / surface / control) e os matizes de cada identidade (carvão + laranja; violeta-escuro + pêssego/lavanda; azul-marinho + violeta). As variantes claras mantêm o matiz e o acento de cada identidade, com canvas claro (L ≥ 0,94) e acento escurecido até passar no CA11. Raios iniciais: `precision` 5/4 px, `ambient` 24/16 px, `cockpit` 18/12 px (cartão/controle). A implementação pode ajustar os valores para passar nos CA11–CA12 e no portão estético (CA21). O que vale é o que fica no `globals.css`, espelhado no `docs/design.md`.

**Tipografia por identidade:**

| Identidade | Display (relógio, temperatura, timer, títulos grandes) | Peso / espaçamento | Corpo e rótulos | Números pequenos |
|---|---|---|---|---|
| `precision` | JetBrains Mono (plano B; era Barlow Semi Condensed) | 700 / 0 (rótulos em maiúsculas com 0,08em) | Atkinson Hyperlegible Next 400/600 | Atkinson Hyperlegible Mono |
| `ambient` | Geist (variável) | 200 / -0,01em | Atkinson Hyperlegible Next 400/600 | Atkinson Hyperlegible Mono |
| `cockpit` | Newsreader (variável, eixo `opsz`) | 300, `opsz` automático pelo tamanho / -0,01em | Atkinson Hyperlegible Next 400/600 | Atkinson Hyperlegible Mono |

**Decisões:**
- **Tokens v2 sem colisão com os v1:** prefixo `--v2-`, em blocos `[data-identity]` com a classe de tema, e tokens v1 intactos. As telas atuais não mudam porque não usam esses nomes. O ADR 0008 detalha a decisão (recomendação da triagem). Alternativa descartada: substituir os tokens atuais e congelar o v1 por outro mecanismo.
- **"Cor da identidade" no servidor, opção visível na #64:** `identity` passa a ser aceito na coluna `accent` (leitura) e vira `accentChoice` para o v2. O formulário de `/settings` e as cinco opções não mudam, porque nas telas v1 ainda não existe acento de identidade para mostrar (recomendação da triagem). Alternativa descartada: expor a opção já na #63, com um efeito que ninguém veria nas telas v1.
- **Atributo próprio para o acento do v2 (`data-accent-choice`):** o `data-accent` e o `Preferences.accent` seguem com a semântica de hoje, que o v1, o `/settings` e os e2e existentes esperam (nulo → `green`). Só um valor separado distingue "nunca escolheu" de "escolheu verde", e é isso que a decisão (a) do operador precisa no v2. Alternativa descartada: mudar o padrão de `accent` para `identity`, o que altera o `data-accent` atual e quebra o `/settings` de quem nunca salvou.
- **Prova visual numa página de amostra protegida:** `/cabine-v2`, sem link, autenticada pelo `src/proxy.ts`, como evidência do portão estético. O PRD manda "prototipar tipografia, OKLCH e tema claro na fundação (item 28) antes de congelar tokens" (tabela de riscos) (recomendação da triagem). Alternativa descartada: só capturas geradas por teste, sem rota, o que impede o operador de abrir a amostra no iPhone 8.
- **Tipografia: Atkinson no corpo, display próprio por identidade:** o corpo segue em Atkinson Hyperlegible Next nas três identidades. O DESIGN-SKOPIA-002 §3 diz "não exigir troca da fonte atual sem evidência", a RES-SKOPIA-002 (Alternativa B) mantém a Atkinson no corpo pela legibilidade, e a crítica dela é ao display ("achata a hierarquia"). O display segue os mockups e a personalidade de cada identidade no PRD (F17):
  - `precision` — JetBrains Mono 700: o instrumento robusto e tabular de `mockups/precision/`. A primeira escolha foi a Barlow Semi Condensed 700, uma grotesca industrial ao estilo DIN, mas ela falhou no CA15 e foi trocada pelo plano B (ver histórico);
  - `ambient` — Geist 200: a sans geométrica fina e contemplativa de `mockups/ambient/`, citada pela RES-SKOPIA-002;
  - `cockpit` — Newsreader 300 com `opsz` automático: a serifa editorial do relógio de `mockups/cockpit/hoje.png`. O `next/font` só aceita o eixo óptico com o peso variável. O operador aprovou o ajuste automático (≈60 em `text-6xl`), sem fixar 72.

  Todas são OFL (licença conferida nos METADATA.pb da Google Fonts e registrada no CA20), estão no catálogo do `next/font/google` (conferido) e cobrem PT-BR pelo subconjunto `latin`. Alternativas descartadas: Allo (fora da Google Fonts, exigiria versionar os arquivos e revisar a licença à mão, e a RES-SKOPIA-002 a põe como candidata a substituir a Atkinson também no corpo, o que o DESIGN não pede); JetBrains Mono ou Geist Mono no display das três (diferencia pouco as identidades, contra o pedido do operador; a JetBrains Mono ficou só no `precision`, pelo plano B); Fraunces no `cockpit` (eixos `WONK`/`SOFT` mais expressivos que o mockup); Chakra Petch no `precision` (só 5 pesos e sem variante condensada; testada no plano B, também falhou no CA15 com 165 × 101 px); Barlow Semi Condensed no `precision` (o arquivo `latin` servido ao `next/font` falhou no CA15: `00:00` = 147 px, `11:11` = 143 px); Atkinson Hyperlegible Next 200 no `ambient` (o zero cortado pesa no relógio grande, crítica da RES-SKOPIA-002).
- **Plano B tipográfico:** se uma fonte display falhar no CA15 (sem `tnum`) ou o operador a recusar no CA21, a troca se limita àquela identidade, entre as alternativas acima, registrada no histórico da spec. Aplicado em 2026-12-07 ao `precision`: JetBrains Mono.
- **OKLCH sem fallback sRGB:** o piso de navegadores do projeto já é o do Tailwind CSS 4 (Safari 16.4+, Chrome 111+, Firefox 128+), e todos eles têm `oklch()`. O iOS 15 está fora por decisão do mantenedor (#59). O operador condicionou o fallback a essa matriz. Alternativa descartada: hex sRGB duplicado, sem navegador suportado que precise dele.
- **Fontes display só na página de amostra:** carregadas por `src/lib/cabine-v2/fonts.ts`, importado só por `src/app/cabine-v2/page.tsx`. Pela doc do `next/font`, uma fonte chamada numa página só é pré-carregada na rota dela. Elas sobem para o layout raiz na primeira issue de tela compartilhada (#64). Alternativa descartada: declarar no layout raiz já, o que obrigaria todas as rotas a baixar três famílias sem uso.
- **Contraste calculado por teste, a partir do CSS:** o teste lê os valores `oklch()` do `globals.css`, converte e mede, em vez de confiar numa tabela à mão. Assim o `docs/design.md` e o CSS não divergem em silêncio. Alternativa descartada: só a tabela de contraste no `docs/design.md`, como na SPEC-10, que só confere os valores.

**Fontes da documentação:**
- next 16.4.6 — doc local `node_modules/next/dist/docs/01-app/03-api-reference/02-components/font.md` (seções `weight`, `axes`, `preload` e "Preloading": fonte chamada numa página só é pré-carregada na rota dela) e catálogo `node_modules/next/dist/compiled/@next/font/dist/google/font-data.json` (Barlow Semi Condensed: pesos 100–900 estáticos, `latin`; Geist: variável `wght` 100–900, `latin`; Newsreader: variável `wght` 200–800 e `opsz` 6–72, `latin`; Atkinson Hyperlegible Next/Mono: variáveis 200–800; JetBrains Mono: variável `wght` 100–800, `latin`). A mesma doc diz que `axes` só vale com o peso `variable` ou omitido.
- Google Fonts — `METADATA.pb` de `ofl/jetbrainsmono`, `ofl/geist` e `ofl/newsreader` no repositório `google/fonts`: `license: "OFL"` e subconjunto `latin`.
- tailwindcss 4.3.5 — Context7 `/tailwindlabs/tailwindcss.com`, "Browser support" (Safari 16.4+, Chrome 111+, Firefox 128+). Versão não confirmada: o Context7 não tem a 4.3 indexada e serviu a documentação atual da v4.
- Suporte a `oklch()` no Safari desde a 15.4 — não verificada (conhecimento do modelo). Dentro do piso do Tailwind 4, não muda a decisão.
- drizzle-kit 0.31.11 — sem API nova: a migração sai do `make db-generate` já usado no projeto.
- gh 2.106.0 — o desenho técnico não cita comando do `gh`.

**ADR:** [docs/adr/0008-tokens-do-cabine-v2-por-identidade.md](../docs/adr/0008-tokens-do-cabine-v2-por-identidade.md) (aceito)

## Testes
- `make test`:
  - `parse.test.ts`: tabelas de identidade (CA2), cor de ação e escolha de acento (CA4) e formulário (CA5);
  - `preferences-alert.test.tsx`: CA3;
  - `settings-form.test.tsx`: CA5;
  - `layout.test.tsx`: atributos do `<html>` (CA7);
  - `contrast.test.ts`: pares conhecidos;
  - `globals.test.ts`: varredura de uso do `--v2-*` (CA9), presença e formato dos tokens (CA10) e contraste das paletas e das cores explícitas (CA11, CA12), e os testes atuais da SPEC-10 sem mudança;
  - `store.db.test.ts`: coluna, leitura e preservação da `identity` (CA1, CA6).
- `make e2e`, em `e2e/cabine-v2.spec.ts`:
  - estilo computado dos tokens v1 em `/`, `/settings` e `/login` para a matriz identidade × acento × tema (CA8);
  - `--v2-accent` das amostras (CA13);
  - `font-family` e peso do display (CA14);
  - larguras de `00:00` e `11:11` (CA15);
  - ausência das famílias display nas rotas atuais, lendo o HTML e as folhas de estilo ligadas (CA16);
  - redirecionamento sem sessão (CA17);
  - cabeçalhos, conteúdo, foco por teclado e ausência de link (CA18);
  - `scrollWidth` nas quatro viewports (CA19).

  O resto do `make e2e` precisa continuar verde sem mudar expectativas (CA8).
- `make screenshots`: `e2e/telas/cabine-v2.spec.ts` gera `cabine-v2--padrao`, `cabine-v2--cor-de-acao` e `cabine-v2--tema-claro`, em celular e computador, para o CA21.
- `make lint` verde.

## Passos de produção
- Aplicar a migração nova (coluna `identity`) no deploy desta versão, pelo procedimento do `docs/runbook.md` (backup antes e `docker compose run -T --rm migrate` antes de trocar o `app`). A coluna é nulável e o código trata nulo como `cockpit`, então a ordem não quebra a versão anterior.

## Riscos e dúvidas
- **Tamanho:** a issue está no limite do G (seis paletas, três fontes, página, preferência e migração). Se os ajustes do portão estético passarem de uma rodada, vale levar a calibração fina das variantes claras para a #64, preservando os CA11–CA12.
- **`tnum` nas fontes display:** confirmado pelo CA15. A Barlow Semi Condensed falhou e foi trocada pelo plano B. A Geist e a Newsreader passaram.
- **Peso da Newsreader:** o arquivo `latin` variável (`wght` + `opsz`) tem 132 KB, contra 22 KB da JetBrains Mono e 13 KB da Geist. A otimização fica para a #64 (ver "Fora de escopo").
- **Gama sRGB:** valores `oklch()` fora da gama são recortados pelo navegador. O teste de contraste usa a mesma conversão com recorte, para medir o que aparece na tela.
- **Superfície translúcida do `ambient`:** o contraste é medido contra o canvas sólido. Os fundos atmosféricos (gradientes) da #64 precisarão medir de novo sobre o pior ponto do gradiente.
- **Quem nunca salvou Configurações e salva na #63:** o formulário grava `green` explicitamente, como já faz hoje. Pela decisão do operador (preferência existente preservada), essa pessoa verá verde nas telas v2 até escolher "Cor da identidade" na #64. Para o usuário único atual, que já salvou Configurações, nada muda.
- **`identity` guardado e salvo em `/settings` na #63:** só é alcançável editando o banco, porque a interface não grava esse valor nesta issue. O formulário mostra "Verde" e, se salvar, grava `green`. A #64 elimina o caso ao pôr a opção na lista.

## Histórico
- 2026-12-07: criação.
- 2026-12-07: mudança (alterar) — plano B tipográfico, aprovado pelo operador na issue. A Barlow Semi Condensed falhou no CA15 (`00:00` = 147 px, `11:11` = 143 px), e a Chakra Petch também (165 × 101 px). O `precision` passa à JetBrains Mono 700 (180 × 180 px). A Newsreader mantém o `opsz` automático, sem fixar 72, e a otimização tipográfica fica para a #64. CAs: incluídos nenhum; removidos nenhum; alterados CA14, CA16. Implementação afetada: `src/lib/cabine-v2/fonts.ts`, `e2e/cabine-v2.spec.ts` e `docs/design.md`, que já seguem o ajuste.
