# SPEC-49: PWA standalone e compatibilidade com iOS: manifesto, ícones, meta tags, safe areas e liberação de ativos públicos no proxy

**Issue:** #49 · **PRD:** base, F10 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-05

## Contexto
No marco M5 (Consolidação operacional, item 20 do fatiamento em `docs/prd.md`), o skopia precisa recuperar paridade operacional com o Focus Dock para operar como PWA standalone instalada na tela inicial do iOS — tendo como dispositivo de referência o Apple iPhone 8 (tela LCD, 667 × 375 px em paisagem, iOS 16). Hoje a aplicação ainda não publica manifesto web nem ícones, não declara `viewport-fit=cover` nem as meta tags de web app da Apple, bloqueia ativos estáticos fora de `_next/*` e `/favicon.ico` no `src/proxy.ts` (ADR 0002) e apresenta assimetrias residuais no uso de `env(safe-area-inset-*)` nas telas de login, configurações, modo noturno e estado vazio do carrossel. Esta issue entrega a base técnica e visual de PWA standalone coerente com o Design System Cabine (`docs/design.md`), deixando a homologação física integrada no iPhone 8 em produção para a #53 e mantendo o modo offline completo fora de escopo.

## Objetivo
O skopia passa a ser instalável e operável como PWA standalone compatível com iOS, publicando manifesto web, conjunto completo de ícones no padrão visual Cabine, meta tags e `viewport-fit=cover`, respeitando as quatro bordas de `safe-area-inset-*` em todas as telas e liberando estritamente os ativos públicos da PWA no `src/proxy.ts` sem enfraquecer a proteção por padrão das demais rotas.

## Comportamento esperado

### 1. Manifesto web (`/manifest.webmanifest`)
- `GET /manifest.webmanifest` responde `200 OK` (com ou sem sessão) com JSON válido do Web App Manifest:
  - `name`: `"skopia"`
  - `short_name`: `"skopia"`
  - `description`: `"Painel de mesa para um celular em modo paisagem."`
  - `id`: `"/"`
  - `start_url`: `"/"`
  - `scope`: `"/"`
  - `display`: `"standalone"`
  - `orientation`: `"any"` (permite uso principal em paisagem na mesa e uso confortável em retrato em `/login` e `/settings`)
  - `lang`: `"pt-BR"`
  - `background_color`: `"#010101"` (token `--background` do tema escuro padrão do Design System Cabine)
  - `theme_color`: `"#010101"` (token `--background` do tema escuro padrão do Design System Cabine)
  - `icons`:
    - `{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" }`
    - `{ src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" }`
    - `{ src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }`

### 2. Identidade visual e conjunto de ícones (`public/icons/*` e `public/favicon.ico`)
- Os ícones traduzem o Design System Cabine (`docs/design.md`) para a tela inicial do celular e abas do navegador:
  - **Composição visual:** instrumento de mesa minimalista sobre fundo escuro opaco `#010101` (`--background`), moldura/visor horizontal em `#070707` (`--card`) com fio `#2e2e2e` (`--border`), marca tipográfica/geométrica limpa em `#eeeeee` (`--foreground`) e um único ponto indicador de estado ativo em `#00c66d` (`--accent` padrão), sem sombras nem gradientes decorativos.
  - **Arquivos publicados:**
    - `public/icons/icon.svg`: ícone vetorial escalável (também usado como favicon moderno).
    - `public/icons/icon-192.png`: PNG opaco de `192 × 192 px` (`purpose: "any"`).
    - `public/icons/icon-512.png`: PNG opaco de `512 × 512 px` (`purpose: "any"`).
    - `public/icons/icon-maskable-512.png`: PNG opaco de `512 × 512 px` (`purpose: "maskable"`), com fundo `#010101` preenchendo 100% do quadro e glifo central contido na zona segura central (margem mínima de 20% em cada lado, garantindo integridade dentro do círculo de 80% de diâmetro da especificação maskable).
    - `public/icons/apple-touch-icon.png`: PNG opaco de `180 × 180 px` para a tela inicial do iOS, sem transparência no fundo (o iOS aplica a máscara squircle e preenche transparência de preto chapado).
    - `public/favicon.ico`: favicon clássico (`32 × 32 px`) na raiz de `public/` para evitar respostas `404` em requisições automáticas de navegadores.

### 3. Meta tags de PWA/iOS e `viewport-fit=cover` (`src/app/layout.tsx`)
- Toda página renderizada pelo `RootLayout` (`/`, `/login`, `/settings`) emite no `<head>`:
  - `<link rel="manifest" href="/manifest.webmanifest">` (injetado automaticamente pelo Next.js a partir de `src/app/manifest.ts`);
  - `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` — ativa `env(safe-area-inset-*)` no iOS sem incluir `user-scalable=no` nem `maximum-scale=1` (preserva zoom e acessibilidade);
  - `<meta name="theme-color" content="#010101">`;
  - `<meta name="application-name" content="skopia">`;
  - `<meta name="mobile-web-app-capable" content="yes">`;
  - `<meta name="apple-mobile-web-app-capable" content="yes">` (necessária explicitamente para iOS 16 no Apple iPhone 8, pois `appleWebApp.capable` no Next.js 16.4.6 emite apenas `mobile-web-app-capable`);
  - `<meta name="apple-mobile-web-app-title" content="skopia">`;
  - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`;
  - `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" sizes="180x180" type="image/png">`;
  - `<link rel="icon">` apontando para `/icons/icon.svg`, `/icons/icon-192.png` e `/icons/icon-512.png`.

### 4. Liberação estrita de ativos públicos no `src/proxy.ts`
- O `config.matcher` de `src/proxy.ts` deixa fora da verificação de sessão apenas:
  - `/api/auth` e `/api/auth/*` (já existente);
  - `/api/health` e `/api/health/*` (já existente);
  - `/_next/static/*` e `/_next/image/*` (já existentes, refinados com limite `(?:/|$)`);
  - `/favicon.ico` (ancorado ao fim da URL com `$`);
  - `/manifest.webmanifest` (ancorado ao fim da URL com `$`);
  - os cinco arquivos exatos em `/icons/`: `/icons/icon-192.png`, `/icons/icon-512.png`, `/icons/icon-maskable-512.png`, `/icons/apple-touch-icon.png` e `/icons/icon.svg` (lista fechada ancorada com `$`).
- **Casos de erro e proteção por padrão:**
  - Qualquer rota protegida (`/`, `/settings`, `/api/*` fora das exceções de auth/health) sem sessão ou com cookie de sessão expirado/inválido continua respondendo `307` para `/login` (rotas de página) ou `401` `{"error":"unauthorized"}` com `Cache-Control: no-store` (rotas `/api/*`).
  - Caminhos parecidos ou manipulados — como `/manifest.webmanifest/extra`, `/manifest.webmanifest.bak`, `/icons`, `/icons/`, `/icons/outro.png`, `/icons/icon-192.png/extra`, `/icons/../settings`, `/icons-privado`, `/api/icons/icon-192.png`, `/favicon.ico/x` e `/_next/static-fake` — **continuam passando pelo proxy** e exigindo sessão.

### 5. Auditoria e correção de `safe-area-inset-*` e fundo do viewport
- Com `viewport-fit=cover` ativo, todas as telas e camadas devem respeitar independentemente os quatro insets (`top`, `right`, `bottom`, `left`) em retrato e em paisagem (ambas as orientações de entalhe/borda):
  - **`src/app/login/page.tsx`:** corrigir `px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]` (que ignorava `right` e `bottom`) para `pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]`.
  - **`src/app/settings/page.tsx`:** corrigir `px-[max(1rem,env(safe-area-inset-left))]` (que ignorava `right`) para `pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]`, mantendo `pt-[max(0.5rem,env(safe-area-inset-top))]` e `pb-[max(1.5rem,env(safe-area-inset-bottom))]`.
  - **`src/components/night-mode/night-mode-layer.tsx`:** corrigir `px-[max(1rem,env(safe-area-inset-left))]` (que ignorava `right`) para `pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]`, mantendo `pt` e `pb` já existentes.
  - **`src/components/carousel/carousel.tsx` (estado vazio `count === 0`):** adicionar `pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]` na `<section>` vazia.
  - **`src/app/globals.css`:** aplicar `background-color: var(--background);` em `html, body` (em vez de apenas `body`), evitando clarão branco sob a barra de status translúcida ou durante o bounce elástico no iOS standalone.
  - **Demais telas/componentes já auditados e conformes (preservados sem regressão):** os 7 painéis do carrossel (`TodayPanel`, `AgendaPanel`, `TasksPanel`, `WeatherPanel`, `ProductivityPanel`, `SpotifyPanel`, `WindyMapPanel`), controles de navegação do `Carousel` (setas laterais e pontos inferiores), link `"Configurações"` em `PanelDeck` e `NightModeLayer`, `PreferencesAlert`, `ProductivityGlobalNotice` e `SpotifyLibraryDialog`.

### 6. Ausência de Service Worker e modo offline
- A aplicação não adiciona `sw.js` nem registra `navigator.serviceWorker.register`. A instalação na tela inicial e o modo standalone funcionam via Web App Manifest + meta tags da Apple, conforme o escopo aprovado do M5 em `docs/prd.md`.

## Telas

### login
**Rota:** `/login`

**O que aparece:**
- Contêiner `<main>` ocupando `min-h-dvh`, com fundo `--background` (`#010101` no tema escuro padrão) cobrindo inclusive as bordas de `viewport-fit=cover`, e padding independente nas quatro bordas seguras (`safe-area-inset-top/right/bottom/left`, mínimo `1rem`).
- Coluna centrada de no máximo `360 px` com o título `"skopia"`, os campos `"E-mail"` e `"Senha"` e o botão primário `"Entrar"` (alvos de toque ≥ 44 px, sem overflow horizontal em 667 × 375 px e 390 × 844 px).

**Ações:**
- Preencher e-mail e senha e tocar em `"Entrar"` → autentica e redireciona para `/` (comportamento existente da SPEC-6).

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Abrir `/login` sem sessão | sim |
| erro | Enviar credenciais inválidas ou exceder tentativas | não — estado de erro do formulário já coberto por `src/app/login/login-form.test.tsx` e inalterado visualmente por esta issue |
| carregando | Durante o envio do formulário de login | não — transitório durante a requisição de login |

**Referência:** nenhuma

### configuracoes
**Rota:** `/settings`

**O que aparece:**
- Contêiner `<main>` com rolagem vertical e padding seguro independente nas quatro bordas (`pt` com `safe-area-inset-top`, `pr` com `safe-area-inset-right`, `pb` com `safe-area-inset-bottom`, `pl` com `safe-area-inset-left`), mantendo o link fantasma `"Voltar"` no topo esquerdo, a coluna centrada de no máximo `480 px` com todos os blocos de configuração (SPEC-10 a SPEC-39) e o botão `"Sair"` ao final, sem overflow horizontal.

**Ações:**
- Tocar em `"Voltar"` → retorna para `/`.
- Alterar preferências e tocar em `"Salvar"` → persiste as preferências no servidor.
- Tocar em `"Sair"` → encerra a sessão e redireciona para `/login`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Abrir `/settings` autenticado com preferências preenchidas (já coberto por `e2e/telas/configuracoes.spec.ts`) | sim |

**Referência:** nenhuma

### modo-noturno
**Rota:** `/` (com modo noturno ativo)

**O que aparece:**
- Camada fixa em tela cheia (`fixed inset-0`) na escada escura noturna (`--night-background: #000000`), com padding independente nas quatro bordas seguras (`top`, `right`, `bottom`, `left`, mínimo `1rem`), exibindo relógio `HH:MM` (80 px mono), data por extenso, clima resumido e link `"Configurações"` no canto superior direito respeitando `safe-area-inset-top` e `safe-area-inset-right`.

**Ações:**
- Tocar em `"Configurações"` → navega para `/settings`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Abrir `/` dentro da janela de modo noturno com local do clima configurado (já coberto por `e2e/telas/modo-noturno.spec.ts`) | sim |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `GET /manifest.webmanifest` responde `200` (com ou sem sessão) com `Content-Type` de manifesto/JSON e corpo contendo `name: "skopia"`, `short_name: "skopia"`, `id: "/"`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `orientation: "any"`, `lang: "pt-BR"`, `background_color: "#010101"`, `theme_color: "#010101"` e os 3 ícones PNG (`192x192` `any`, `512x512` `any` e `512x512` `maskable`). | unitário (`src/app/manifest.test.ts`) e e2e (`e2e/pwa.spec.ts`) |
| CA2 | Os arquivos `public/icons/icon-192.png` (192×192), `public/icons/icon-512.png` (512×512), `public/icons/icon-maskable-512.png` (512×512), `public/icons/apple-touch-icon.png` (180×180), `public/icons/icon.svg` e `public/favicon.ico` existem, seguem a paleta Cabine (`#010101`, `#00c66d`, `#eeeeee`, fundo opaco nos PNGs e zona segura no maskable) e respondem `200` com `Content-Type` de imagem e dimensões reais correspondentes. | unitário (`src/app/manifest.test.ts` conferindo cabeçalho PNG/dimensões e SVG) e e2e (`e2e/pwa.spec.ts` fazendo `GET` sem sessão em cada ativo) |
| CA3 | O `<head>` das páginas (`/login` e `/`) contém `<link rel="manifest" href="/manifest.webmanifest">`, `<meta name="viewport">` com `width=device-width`, `initial-scale=1` e `viewport-fit=cover` (sem `user-scalable=no` nem `maximum-scale=1`), `<meta name="theme-color" content="#010101">`, `<meta name="application-name" content="skopia">`, `<meta name="mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-title" content="skopia">`, `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`, `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">` e `<link rel="icon">` para os ícones em `/icons/`. | unitário (`src/app/layout.test.tsx`) e e2e (`e2e/pwa.spec.ts`) |
| CA4 | Sem sessão, `GET /manifest.webmanifest`, `GET /favicon.ico` e `GET` nos cinco ativos declarados em `/icons/*` ficam fora do `config.matcher` de `src/proxy.ts` e respondem `200` sem redirecionamento para `/login`. | unitário (`src/proxy.test.ts`) e e2e (`e2e/pwa.spec.ts`) |
| CA5 | **Caso adversarial (sessão expirada ou ausente):** sem sessão ou com cookie de sessão inválido/expirado, rotas protegidas (`/`, `/settings`, `/api/weather`, `/api/tasks`) e caminhos forjados parecidos com os públicos (`/manifest.webmanifest/extra`, `/manifest.webmanifest.bak`, `/icons`, `/icons/`, `/icons/outro.png`, `/icons/icon-192.png/extra`, `/icons/../settings`, `/icons-privado`, `/api/icons/icon-192.png`, `/favicon.ico/x`, `/_next/static-fake`) passam pelo proxy e são barrados (`307` para `/login` em rotas não-API; `401` `{"error":"unauthorized"}` com `Cache-Control: no-store` em `/api/*`). | unitário (`src/proxy.test.ts`) e e2e (`e2e/pwa.spec.ts`) |
| CA6 | `src/app/login/page.tsx`, `src/app/settings/page.tsx`, `src/components/night-mode/night-mode-layer.tsx` e o estado vazio de `src/components/carousel/carousel.tsx` aplicam os insets de safe area independentemente (`top`, `right`, `bottom`, `left`), sem usar `safe-area-inset-left` para o lado direito nem `safe-area-inset-top` para a borda inferior; `src/app/globals.css` aplica `background-color: var(--background)` em `html` e `body`; `/login`, `/` e `/settings` renderizam sem overflow horizontal em `667 × 375 px` e `390 × 844 px`, mantendo alvos de toque ≥ 44 px. | unitário (`src/app/login/page.test.tsx`, `src/app/settings/page.test.tsx`, `src/components/night-mode/night-mode-layer.test.tsx`, `src/components/carousel/carousel.test.tsx`, `src/app/globals.test.ts`) e e2e (`e2e/pwa.spec.ts`) |
| CA7 | Nenhum Service Worker ou cache offline é adicionado nem registrado (`navigator.serviceWorker.register` ausente no código e zero registros ativos no navegador). | manual por busca (`grep -rn "serviceWorker" src/ public/` sem resultado) e e2e (`e2e/pwa.spec.ts`) |
| CA8 | `make build` gera `/manifest.webmanifest` e preserva `public/` no empacotamento `standalone` (conferido no `Dockerfile`, linha 36, e no job `image` do CI); `make screenshots` gera os pares `login--padrao`, `configuracoes--padrao` e `modo-noturno--padrao` em `celular` e `computador`. | e2e (`e2e/telas/login.spec.ts`, `e2e/telas/configuracoes.spec.ts`, `e2e/telas/modo-noturno.spec.ts` via `make screenshots`) e CI (`check`, `e2e`, `image`) |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — os ativos públicos da PWA são estáticos/globais, sem ID nem dono, e a issue não cria rota que leia ou altere registros por ID; entrada vazia ou inválida (inclusive texto malicioso) — a issue não cria nem altera campos digitados pelo usuário; duplo envio — os ativos públicos adicionados aceitam apenas leitura (`GET`) sem mutação no servidor; abuso de limite — a issue não introduz regra de limite de tamanho, quantidade ou frequência (o limite de tentativas do `/login` permanece inalterado da SPEC-6).

## Fora de escopo
- Service Worker, cache offline de páginas/API e suporte a modo offline completo (excluído do M5 em `docs/prd.md`).
- Homologação integrada no dispositivo físico (Apple iPhone 8 em HTTPS/produção, ciclo dia/noite, reabertura de sessão standalone e interrupções de rede), que pertence à #53 (item 24 do PRD).
- Imagens de tela de abertura específicas por resolução de dispositivo (`apple-touch-startup-image`) e Web Push Notifications.
- Alteração de tokens ou regras do Design System Cabine em `docs/design.md`.
- Alteração de schema de banco de dados, migrações ou política de cookies/sessão do Better Auth.
- Screen Wake Lock e proteção OLED / Pixel Shift (fora de compromisso no PRD).

## Desenho técnico

**Arquivos e módulos:**
- **Criados:**
  - `src/app/manifest.ts` — função `manifest(): MetadataRoute.Manifest` com os metadados da PWA e lista de ícones.
  - `src/app/manifest.test.ts` — testes unitários do objeto retornado por `manifest()` e validação dos arquivos binários/SVG em `public/icons/` e `public/favicon.ico` (existência, assinatura PNG/ICO/SVG, dimensões IHDR e cor de fundo opaca `#010101` nos PNGs).
  - `public/icons/icon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`, `public/icons/apple-touch-icon.png` e `public/favicon.ico` — ativos estáticos de ícone no padrão visual Cabine.
  - `src/app/login/page.test.tsx` — teste unitário conferindo os quatro `safe-area-inset-*` independentes no `<main>` de `/login`.
  - `src/app/settings/page.test.tsx` — teste unitário conferindo os quatro `safe-area-inset-*` independentes no `<main>` de `/settings`.
  - `e2e/pwa.spec.ts` — suíte E2E cobrindo manifesto, ícones, meta tags, `viewport-fit=cover`, liberação pública e bloqueio adversarial no proxy (sem sessão e com cookie inválido), ausência de Service Worker e auditoria de layout/overflow em `667 × 375 px` e `390 × 844 px`.
  - `e2e/telas/login.spec.ts` — captura `login--padrao` em `celular` e `computador` para `make screenshots`, usando `test.use({ storageState: { cookies: [], origins: [] } })` para evitar o redirecionamento de usuário autenticado.
- **Alterados:**
  - `src/app/layout.tsx` — exportar `viewport: Viewport` (`width: "device-width"`, `initialScale: 1`, `viewportFit: "cover"`, `themeColor: "#010101"`) e complementar `metadata: Metadata` (`applicationName`, `appleWebApp`, `icons`, `other["apple-mobile-web-app-capable"]`).
  - `src/app/layout.test.tsx` — adicionar testes para `viewport` e `metadata` exportados (CA3).
  - `src/proxy.ts` — atualizar `config.matcher` para excluir estritamente `/manifest.webmanifest`, `/favicon.ico` e a lista fechada dos cinco ativos em `/icons/*`, mantendo ancoragem por `$` e `(?:/|$)`.
  - `src/proxy.test.ts` — adicionar casos positivos para todos os ativos públicos da PWA e casos negativos/adversariais de sufixo, subcaminho, prefixo parecido e traversal.
  - `src/app/login/page.tsx` — substituir `px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]` pelos quatro insets independentes (`pt`, `pr`, `pb`, `pl`).
  - `src/app/settings/page.tsx` — separar `pl-[max(1rem,env(safe-area-inset-left))]` e `pr-[max(1rem,env(safe-area-inset-right))]`.
  - `src/components/night-mode/night-mode-layer.tsx` — separar `pl-[max(1rem,env(safe-area-inset-left))]` e `pr-[max(1rem,env(safe-area-inset-right))]`.
  - `src/components/night-mode/night-mode-layer.test.tsx` — conferir os quatro insets independentes na `<section>` do modo noturno.
  - `src/components/carousel/carousel.tsx` e `src/components/carousel/carousel.test.tsx` — adicionar os quatro insets de safe area no estado vazio (`count === 0`) e testar.
  - `src/app/globals.css` e `src/app/globals.test.ts` — aplicar `background-color: var(--background)` em `html, body` e cobrir no teste de CSS.
- **Conferidos e mantidos sem alteração:**
  - `Dockerfile` — a linha 36 (`COPY --from=build --chown=node:node /app/publi[c] ./public`) já copia automaticamente a nova pasta `public/` para a imagem `standalone` de produção; não precisa mudar.
  - `next.config.ts` — já usa `output: "standalone"` e o cabeçalho CSP restringe apenas `frame-src` (Windy), sem bloquear manifesto nem ícones; não precisa mudar.
  - `docs/design.md` — já existe e permanece inalterado.
  - `e2e/telas/configuracoes.spec.ts` e `e2e/telas/modo-noturno.spec.ts` — já geram `configuracoes--padrao` e `modo-noturno--padrao` no `make screenshots`.

**Dados:** nenhuma alteração de tabela, coluna ou migração.

**Interfaces:**
- `export default function manifest(): MetadataRoute.Manifest` em `src/app/manifest.ts` → exposta pelo Next.js como `GET /manifest.webmanifest` (pública, sem sessão).
- `export const viewport: Viewport` e `export const metadata: Metadata` em `src/app/layout.tsx` → geram as tags `<meta>` e `<link>` do `<head>`.
- `export const config = { matcher: [...] }` em `src/proxy.ts`:
  ```ts
  export const config = {
    // Fora: rotas do Better Auth, o healthcheck, os ativos estáticos do Next e os ativos públicos da PWA.
    matcher: [
      "/((?!api/auth(?:/|$)|api/health(?:/|$)|_next/static(?:/|$)|_next/image(?:/|$)|favicon\\.ico$|manifest\\.webmanifest$|icons/(?:icon-192\\.png|icon-512\\.png|icon-maskable-512\\.png|apple-touch-icon\\.png|icon\\.svg)$).*)",
    ],
  };
  ```
- Ativos estáticos públicos servidos em `GET /favicon.ico` e `GET /icons/{icon.svg,icon-192.png,icon-512.png,icon-maskable-512.png,apple-touch-icon.png}`.

**Decisões:**
- **Sem Service Worker nem cache offline (recomendação da triagem):** não implementar Service Worker nem cache offline, porque `docs/prd.md` (seções "Fora de escopo" e "Requisitos não funcionais") exclui explicitamente o modo offline completo do M5. Alternativa descartada: adicionar um Service Worker mínimo para cache de ativos estáticos.
- **Identidade visual escura do Design System Cabine no manifesto e ícones (recomendação da triagem):** usar os tokens do tema escuro padrão de `src/app/globals.css` (`#010101` em `background_color`, `theme_color` e fundo dos ícones, com `#00c66d` de destaque e `#eeeeee` principal), mantendo coerência com o restante da interface. Alternativa descartada: paleta clara como padrão do manifesto.
- **Verificação automatizada na #49 e homologação física na #53 (recomendação da triagem):** cobrir manifesto, ícones, meta tags, `viewport-fit=cover`, safe areas e liberação no proxy com testes unitários e E2E, deixando a homologação integrada no iPhone 8 físico para a #53 conforme o fatiamento do PRD. Alternativa descartada: condicionar o aceite da #49 a teste físico completo no dispositivo.
- **Manifesto tipado em `src/app/manifest.ts`:** usar a convenção nativa do App Router (`MetadataRoute.Manifest`), que gera `/manifest.webmanifest`, valida os campos em TypeScript e injeta `<link rel="manifest">` automaticamente no `<head>`. Alternativa descartada: `public/manifest.json` estático linkado manualmente.
- **Tag legada `apple-mobile-web-app-capable` via `metadata.other`:** no Next.js 16.4.6, `appleWebApp.capable: true` emite apenas `mobile-web-app-capable="yes"`; declarar `other: { "apple-mobile-web-app-capable": "yes" }` garante o modo standalone no iOS 16 (Apple iPhone 8). Alternativa descartada: confiar apenas em `appleWebApp.capable` sem a tag da Apple.
- **Lista fechada e ancorada no `config.matcher` de `src/proxy.ts`:** liberar apenas os caminhos exatos do manifesto, favicon e dos cinco arquivos em `/icons/*` com `$`, em vez de abrir extensões globais (`.*\\.png$`) ou o prefixo `/icons/` inteiro, evitando exposição acidental de rotas futuras ou bypass por sufixo/traversal. Alternativa descartada: excluir qualquer `.png`/`.svg` ou todo o prefixo `/icons/` no matcher.
- **`orientation: "any"` e zoom preservado no `viewport`:** manter rotação livre entre paisagem (mesa) e retrato (`/login` e `/settings`) e não definir `userScalable: false` nem `maximumScale: 1`, preservando a acessibilidade de `docs/design.md`. Alternativa descartada: travar `orientation: "landscape"` e desabilitar zoom no viewport.
- **Ícones PNG/ICO/SVG estáticos versionados em `public/`:** pré-gerar PNGs opacos (`180×180`, `192×192`, `512×512`, `512×512` maskable) e `favicon.ico` a partir da arte Cabine (`icon.svg`), evitando geração dinâmica em runtime via `next/og` (`ImageResponse`) e garantindo resposta estática imediata. Alternativa descartada: gerar ícones via `src/app/icon.tsx` e `src/app/apple-icon.tsx`.

**Fontes da documentação:**
- `next` `16.4.6` — documentação local instalada (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/manifest.md`, `.../01-metadata/app-icons.md`, `.../03-file-conventions/proxy.md`, `.../04-functions/generate-viewport.md`, `.../04-functions/generate-metadata.md`, `.../02-guides/progressive-web-apps.md`) e inspeção de tipos/emissão em `node_modules/next/dist/lib/metadata/metadata-elements.js` e `types/manifest-types.d.ts` (confirmado que `appleWebApp.capable` emite apenas `mobile-web-app-capable`, `metadata.other` emite pares `<meta name content>`, `viewport.viewportFit` aceita `"cover"` e `app/manifest.ts` expõe `/manifest.webmanifest`).
- `@playwright/test` `1.65.1` — `package.json`, `playwright.config.ts` e `playwright.telas.config.ts`.
- `tailwindcss` `4.3.5` — `package.json` e convenções de utilitários `env(safe-area-inset-*)` já em uso em `src/app/` e `src/components/`.

**ADR:** nenhum (segue ADR 0002 para proteção por padrão no `src/proxy.ts` e ADR 0003 para cobertura E2E).

## Testes
- **Unitários (`make test`):**
  - `src/app/manifest.test.ts`: valida todos os campos do objeto retornado por `manifest()` (CA1); lê os arquivos em `public/icons/` e `public/favicon.ico`, valida assinaturas PNG/ICO/SVG, dimensões exatas nos cabeçalhos IHDR (`192×192`, `512×512`, `512×512`, `180×180`), ausência de canal alfa/transparência no fundo dos PNGs (cor `#010101` nos cantos) e uso das cores Cabine no `icon.svg` (CA2).
  - `src/app/layout.test.tsx`: valida `viewport` (`width`, `initialScale`, `viewportFit: "cover"`, `themeColor: "#010101"`, ausência de `userScalable: false` e `maximumScale`) e `metadata` (`applicationName`, `appleWebApp`, `icons`, `other["apple-mobile-web-app-capable"]`) além dos testes já existentes de tema e cor de ação (CA3).
  - `src/proxy.test.ts`: testa `config.matcher` com todos os caminhos públicos autorizados (`/manifest.webmanifest`, `/favicon.ico`, os 5 arquivos em `/icons/*`, `/api/health`, `/api/auth/*`, `/_next/static/*`, `/_next/image`) retornando `false` (CA4) e todos os caminhos protegidos e adversariais (`/`, `/login`, `/settings`, `/api/x`, `/manifest.webmanifest/extra`, `/manifest.webmanifest.bak`, `/icons`, `/icons/`, `/icons/outro.png`, `/icons/icon-192.png/extra`, `/icons/../settings`, `/icons-privado`, `/api/icons/icon-192.png`, `/favicon.ico/x`, `/_next/static-fake`) retornando `true` (CA5).
  - `src/app/login/page.test.tsx`, `src/app/settings/page.test.tsx`, `src/components/night-mode/night-mode-layer.test.tsx`, `src/components/carousel/carousel.test.tsx` e `src/app/globals.test.ts`: conferem o uso independente dos quatro `safe-area-inset-*` nas telas corrigidas e `background-color: var(--background)` em `html` no `globals.css` (CA6).
- **Ponta a ponta (`make e2e` e `make screenshots`):**
  - `e2e/pwa.spec.ts`:
    - Usando um contexto HTTP sem cookies (`request` sem `storageState`): verifica `200 OK` e conteúdo de `GET /manifest.webmanifest` (CA1), `200 OK` e `Content-Type` de imagem para `/favicon.ico` e cada ícone listado no manifesto + `/icons/apple-touch-icon.png` + `/icons/icon.svg` (CA2, CA4).
    - **Caso adversarial (CA5):** com contexto sem sessão e também com cookie de sessão falso/expirado, verifica `307` para `/login` em `/`, `/settings`, `/manifest.webmanifest/extra`, `/manifest.webmanifest.bak`, `/icons`, `/icons/outro.png`, `/icons/icon-192.png/extra`, `/icons/../settings`, `/icons-privado`, `/favicon.ico/x` e `401` (`Cache-Control: no-store`) em `/api/weather` e `/api/icons/icon-192.png`.
    - Carrega `/login` (sem sessão) e `/` (autenticado): verifica todas as tags `<link>` e `<meta>` do `<head>` (CA3) e confirma `navigator.serviceWorker.getRegistrations()` vazio (CA7).
    - Em `667 × 375 px` (paisagem) e `390 × 844 px` (retrato), verifica em `/login`, `/` e `/settings` a ausência de overflow horizontal (`documentElement.scrollWidth <= window.innerWidth`), fundo do `html` alinhado ao tema e alvos interativos ≥ 44 px (CA6).
  - `e2e/telas/login.spec.ts` (junto com `e2e/telas/configuracoes.spec.ts` e `e2e/telas/modo-noturno.spec.ts` via `make screenshots`): gera `login--padrao`, `configuracoes--padrao` e `modo-noturno--padrao` nos projetos `celular` e `computador` (CA8).

## Passos de produção
nenhum

## Riscos e dúvidas
- **Matcher do `src/proxy.ts`:** o Next.js compila o `config.matcher` com `path-to-regexp` em tempo de build; se alguma âncora regex comportar-se de forma diferente entre `new RegExp(...)` no teste unitário e o servidor de produção, o teste E2E (`e2e/pwa.spec.ts` contra `pnpm build && pnpm start`) detecta imediatamente qualquer divergência.
- **Comportamento fino no Safari iOS físico (iPhone 8 / iOS 16):** detalhes como aparência exata da barra de status translúcida, persistência de cookie `httpOnly` após reabertura do app standalone e comportamento de safe areas em dispositivo real serão confirmados na homologação física da #53, após o deploy da #52.
- **Cache de ícones no iOS:** o iOS armazena em cache agressivo o ícone da tela inicial quando o usuário adiciona o atalho; a arte final dos ícones Cabine deve ser revisada visualmente no PR desta issue antes da instalação em produção.

## Histórico
- 2026-12-05: criação.
