# SPEC-59: impede exposição de credenciais na URL pelo formulário de login

**Issue:** #59 · **PRD:** F10 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-12-07

## Contexto
Na homologação produtiva da #52, um iPhone 7 com iOS 15.8.8 enviou o formulário de login por GET, com e-mail e senha na URL. O `<form>` de `src/app/login/login-form.tsx` não declara `method` nem `action` e depende só do `event.preventDefault()` do handler, que não existe antes da hidratação nem quando o JavaScript falha. A correção protege o login (F10) e precede a homologação integrada da #53.

## Objetivo
O formulário de login nunca coloca e-mail nem senha na URL, com ou sem o JavaScript inicializado.

## Comportamento esperado
| Situação | O que acontece |
|---|---|
| JavaScript inicializado, envio do formulário | Como hoje (SPEC-6): o handler cancela o envio nativo e chama o Better Auth; erros, limite de tentativas e redirecionamento não mudam |
| JavaScript desativado, quebrado ou ainda não hidratado, envio do formulário | O navegador envia `POST /login`, sem query; o app responde `303` para `/login` e a pessoa volta ao formulário vazio, sem mensagem |
| O mesmo envio com a página aberta numa URL com query (ex.: `/login?x=1`) | O POST vai para `/login`, sem repetir a query |
| `POST /login` com sessão ativa | `303` para `/login`, que, no GET seguinte, redireciona para `/`; o corpo não é reenviado |
| Campos vazios sem JavaScript | A validação nativa (`required`) impede o envio |

O caminho sem JavaScript **não autentica**: o login continua exigindo JavaScript.

## Telas
### login
**Rota:** /login

**O que aparece:**
- Título "skopia", campos "E-mail" e "Senha" e o botão "Entrar", sem mudança visual (`docs/design.md`).

**Ações:**
- Enviar com JavaScript → como hoje.
- Enviar sem JavaScript → a página recarrega em `/login`, com os campos vazios.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | abrir `/login` sem sessão | sim |
| erro | enviar um e-mail e uma senha fictícios errados | sim |
| carregando | durante o envio ("Entrando…") | não — dura menos que a captura |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | O HTML renderizado no servidor traz o formulário de login com `method="post"` e `action="/login"` | unitário |
| CA2 | `POST /login` responde `303` com destino `/login` e `Cache-Control: no-store`, com ou sem sessão, sem consultar a sessão, sem ler o corpo e sem criar cookie de sessão | unitário |
| CA3 | Com JavaScript desativado e sem sessão, enviar o formulário preenchido gera um `POST` para `/login` sem query, recebe `303` e termina em `/login` no mesmo domínio, com o formulário vazio; nenhuma URL requisitada contém o e-mail nem a senha | e2e |
| CA4 | Com JavaScript ativo mas com os arquivos `.js` de `/_next/static` bloqueados (falha de hidratação), o resultado é o mesmo do CA3 | e2e |
| CA5 | Sem JavaScript, enviar o formulário a partir de `/login?x=1` faz o `POST` para `/login`, sem a query | e2e |
| CA6 | Sem JavaScript, uma senha com HTML e separadores de URL (`<script>alert(1)</script>&a=1#b`) não aparece em nenhuma URL nem no HTML da resposta | e2e |
| CA7 | Sem JavaScript, enviar com os campos vazios não faz requisição `POST` e mantém a URL `/login` | e2e |
| CA8 | `POST /login` com sessão ativa termina em `/` por requisições `GET`; nenhum `POST` chega a `/` | e2e |
| CA9 | Com JavaScript, credencial errada, limite de tentativas, botão "Entrando…" e redirecionamento no sucesso continuam como na SPEC-6 | unitário (testes existentes de `login-form.test.tsx`) |
| CA10 | A issue #59 tem um comentário com o diagnóstico do iOS 15: o que foi analisado no build de produção, as construções acima do Safari 15.8 encontradas (com o arquivo gerado) ou a ausência delas, a causa provável, o que só o aparelho confirma e as opções de suporte com o custo de cada uma | manual: leitura do comentário antes do merge |

**Casos adversariais não aplicáveis:** ID de outro usuário — o fluxo não lê nem altera registro com dono; duplo envio — o caminho sem JavaScript não cria nem altera dados; abuso de limite — o caminho sem JavaScript não autentica nem conta tentativas (CA2), e o limite do login com JavaScript não muda.

## Fora de escopo
- Fazer o login funcionar sem JavaScript.
- Dar suporte ao iOS 15 (`browserslist`, dependências, polyfills ou CSS): decisão do mantenedor, depois do diagnóstico.
- Tratar um `GET /login` que já traga credenciais na query (ex.: item antigo do histórico).
- Avisar na tela que o login precisa de JavaScript.
- Apagar logs e trocar a senha já exposta: ação do mantenedor (ver "Passos de produção").

## Desenho técnico
**Arquivos e módulos:**
- `src/app/login/login-form.tsx` (alterado): o `<form>` ganha `method="post"` e `action="/login"`; o handler não muda.
- `src/proxy.ts` (alterado): no começo de `proxy()`, antes do `getSession()`, `POST` em `/login` devolve o `303`. `decide()` e o `config.matcher` não mudam.
- `src/app/login/login-form.test.tsx` e `src/proxy.test.ts` (alterados): testes novos.
- `e2e/login.spec.ts` (novo): CA3 a CA8.
- `e2e/telas/login.spec.ts` (alterado): captura do estado `erro`; roda com `make screenshots`.

**Dados:** nenhum.

**Interfaces:** `POST /login` → `303`, `Location` para `/login` na mesma origem, `Cache-Control: no-store`, sem `Set-Cookie`. `GET /login` não muda.

**Decisões:**
- O POST nativo recebe `303` para `GET /login`, sem ler, ecoar nem registrar o corpo, com ou sem sessão (recomendação da triagem) — a issue pede resposta definida e separa o suporte a navegadores antigos. Alternativa descartada: login sem JavaScript (Server Action ou route handler próprio), que cria um segundo caminho de autenticação com limite de tentativas a garantir.
- O botão continua habilitado antes da hidratação (recomendação da triagem) — o teste sem JavaScript precisa enviar o formulário. Alternativa descartada: renderizá-lo desabilitado até hidratar.
- O diagnóstico do iOS 15 sai da análise do build de produção, sem mudar `browserslist` nem dependências (recomendação da triagem) — a issue separa a correção da decisão de suporte. Alternativa descartada: ajustar o build para o Safari 15 já.
- Os testes de ponta a ponta rodam no Chromium, sem WebKit (recomendação da triagem), conforme o ADR 0003. Alternativa descartada: projeto WebKit, que também não reproduz o Safari 15 do aparelho.
- A resposta fica no `src/proxy.ts` — ele já cobre `/login` e hoje devolveria `307` a quem tem sessão, preservando o corpo. Alternativa descartada: `route.ts` em `/login`, que o App Router não permite ao lado de `page.tsx` e que ficaria depois do redirecionamento do proxy.
- `action="/login"` explícito — sem ele o POST iria para a URL atual, com a query que ela tiver. Alternativa descartada: só `method="post"`.

**Fontes da documentação:**
- next 16.4.6 — `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/next-response.md` e `03-file-conventions/proxy.md` (`NextResponse.redirect`); `04-functions/redirect.md` (307 preserva o método; 303 é seguido por GET). A regra de que `route.ts` não convive com `page.tsx` no mesmo segmento: não verificada.
- @playwright/test 1.65.1 (`javaScriptEnabled`, `page.route`) — não verificada.

**ADR:** nenhum.

## Testes
- `login-form.test.tsx`: `renderToString` do `LoginForm` e conferência de `method` e `action` (CA1); os testes atuais continuam passando (CA9).
- `proxy.test.ts`: chamar `proxy()` com `NextRequest` `POST /login` com corpo; conferir status, `Location`, `Cache-Control`, ausência de `Set-Cookie`, `getSession` não chamado e `bodyUsed` falso (CA2).
- `e2e/login.spec.ts`: sem sessão (`storageState` vazio), exceto no CA8; `javaScriptEnabled: false` nos CA3, CA5, CA6 e CA7; `page.route` abortando os `.js` no CA4. Todas as URLs requisitadas são coletadas e conferidas. Só credenciais fictícias.
- Comandos: `make lint`, `make test`, `make e2e`, `make screenshots`.

## Passos de produção
- Trocar a senha do usuário único com `tools/create-user.mjs` (`docs/runbook.md`), sem digitá-la no iPhone 7 antes do deploy da correção. Não depende do merge.
- Apagar os logs do proxy reverso que tenham a URL com credenciais, inclusive os rotacionados, e o histórico dos navegadores usados no iPhone 7.
- Depois do merge, gerar a imagem (`make prod-image`) e fazer o deploy pelo `docs/runbook.md`, **antes** de começar a #53.
- Conferir no domínio de produção que um `POST /login` vazio responde `303` para `/login`.

## Riscos e dúvidas
- Atrás do proxy reverso, o `Location` precisa apontar para a origem pública; o redirecionamento atual do `proxy.ts` usa a mesma construção, e o último passo de produção confere.
- O diagnóstico pode não achar a causa só pela análise do build; nesse caso o comentário diz isso e lista o que verificar no aparelho.
- Um `GET /login` com credenciais que já esteja no histórico continua chegando ao servidor se for reaberto: por isso o passo de limpar o histórico.

## Histórico
- 2026-12-07: criação.
- 2026-12-07: aprovada.
