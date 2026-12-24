# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # Start Vite dev server with HMR
npm run build     # TypeScript check + Vite production build
npm run lint      # ESLint across all files
npm run preview   # Serve production build locally
npm run test:agenda # Agenda, fuso de Brasília, status e confirmação de escalações
npm run test:account # Ligas ocultas da Home e regra de senha (Minha conta)
```

No test framework is configured.

`npm run lint` currently reports pre-existing errors (mostly `no-explicit-any` in
`src/services/`, `src/types/api-football.ts` and `src/utils/cpfValidation.ts`).
Don't treat a non-zero lint exit as a regression unless the error is in a file you touched.

**Baseline de lint dos arquivos delicados.** `TacticalField.tsx`,
`FullAnalysisMode.tsx` e `FullAnalysisPage.tsx` somam **16 problemas
pré-existentes** (8 errors, 8 warnings). Antes de commitar mudanças neles,
compare — se continuar 16, não houve regressão:

```bash
npx eslint src/components/TacticalField.tsx src/components/FullAnalysisMode.tsx src/pages/FullAnalysisPage.tsx
```

## Como trabalhar neste repositório

**Não faça push sem autorização explícita do Breno.** Ele confere localmente
com `npm run dev` e depois manda subir. Commits locais podem ser feitos à
vontade; o push é o passo que espera o "ok".

**Verifique mudança visual com screenshot, não no escuro.** Já entregamos uma
tela ruim por falta disso. Não há Playwright nem chromium-cli instalados, mas o
Edge do Windows tira screenshot headless:

```bash
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
  --headless=new --disable-gpu --hide-scrollbars --virtual-time-budget=7000 \
  --window-size=1600,900 --screenshot="saida.png" "http://localhost:5173/__preview"
```

As telas internas ficam atrás de `ProtectedRoute`, então o caminho é criar uma
**rota temporária `/__preview`** com um harness de dados falsos, tirar o
screenshot, e **apagar o harness antes de commitar**. Reproduza no harness o que
o app real tem (ex.: o `tabsSlot` das cenas altera a altura do campo) — sem
isso o screenshot mente.

Ressalvas medidas: o Edge headless **não desce abaixo de ~490px de viewport**,
mesmo com `--window-size` menor; dá para validar até o breakpoint `sm`, mas
390px real depende de aparelho/DevTools. E o screenshot pode ser capturado numa
largura diferente da renderizada — se algo parecer "cortado", **meça**
(`document.body.scrollWidth` vs `documentElement.clientWidth`) antes de
concluir que há overflow.

**Comportamento (não só layout) dá para testar de verdade.** Screenshot não
prova atalho de teclado nem `contentEditable`. O Edge aceita CDP e o Node 24
tem `WebSocket` global, então dá para dirigir a página sem instalar nada:

```bash
msedge.exe --headless=new --disable-gpu --remote-debugging-port=9222 \
  --user-data-dir=<temp> "http://localhost:5173/__preview/x"
# depois: GET /json/list → webSocketDebuggerUrl → Runtime.evaluate,
# Input.dispatchKeyEvent, Input.dispatchMouseEvent, Page.navigate
```

Duas armadilhas que já deram resultado falso:

- Para digitar, mande **`keyDown` com `text`** num único evento. Mandar
  `keyDown` + `char` insere o caractere **duas vezes**, e um `char` avulso
  ignora o `preventDefault` do handler — foi assim que um espaço "sobrou" na
  tela e pareceu bug do app.
- `ctrl+A` + `Delete` num `contentEditable` deixa blocos vazios para trás. Entre
  um caso de teste e outro, **recarregue a página** (`Page.navigate`) em vez de
  limpar o editor, senão o resíduo contamina o caso seguinte.

## Architecture

**Zona 14** is a tactical football analysis tool. Coaches/analysts create analysis boards, draw formations and movement (arrows/rectangles) on an interactive soccer field, search players and teams via API-Football, and share analyses via public tokens.

### Stack

- React 19 + TypeScript 5 via Vite 7
- React Router DOM 7 for routing
- Tailwind CSS 3 for styling (custom dark theme)
- Supabase for auth (OAuth) and database (PostgreSQL)
- Axios + API-Football (`v3.football.api-sports.io`) for external data
- html2canvas + jsPDF for PDF export

### Environment Variables

All Supabase and API-Football credentials live in `.env` (not versioned — see `.env.example`)
as `VITE_*` vars. Vite proxies API-Football calls through `/api-football`, injecting the
API key header from `VITE_API_FOOTBALL_KEY` — this avoids CORS in dev and matches Vercel config.

**Any `VITE_*` variable is inlined into the client bundle at build time and is therefore
public.** Server-only secrets must be declared without the `VITE_` prefix and read from a
Vercel Function (see `api/proxy-logo.js`).

### Data Model

The central entity is `AnalysisData` in [src/services/analysisService.ts](src/services/analysisService.ts). An analysis has multiple `AnalysisBoard`s (offensive/defensive or custom), each containing:
- `players: Player[]` — positioned as percentages on the field, with color, number, note, starter status
- `arrows: Arrow[]` — movement indicators with start/end coordinates
- `rectangles: Rectangle[]` — zone highlights

The `events` field (`any[]`, stored as JSON in the DB) may contain a `{ type: '_meta', videoUrl: string }` entry storing a YouTube highlight URL without a schema change. `FullAnalysisPage` reads it into `videoUrl` and filters it out before displaying the match timeline.

> This `_meta` convention was introduced by the (now removed) Copa do Mundo 2026 feature,
> which injected a highlight URL when creating an analysis from a fixture. **Existing
> analyses still carry it**, so the read path in `FullAnalysisPage` and `HighlightsModal`
> must be preserved. Nothing writes `_meta` anymore.

`competition` (nome do campeonato) é opcional no banco: a migration
[20260731_add_competition.sql](supabase/migrations/20260731_add_competition.sql)
adiciona a coluna. **Enquanto ela não rodar, o app continua funcionando** —
`getMyAnalyses` detecta o erro de coluna inexistente, marca `competitionColumn`
como `'absent'` e refaz a consulta sem o campo. A escrita só envia `competition`
depois de confirmar que a coluna existe, para não derrubar o insert inteiro.

Types are defined in [src/types/](src/types/).

### Page Structure

| Page | Route | Purpose |
|------|-------|---------|
| `Login` | `/login` | Supabase auth |
| `Home` | `/` | Home do analista — landing pós-login |
| (removida) | `/nova-analise` | Redireciona para `/`: a análise livre nasce na Home (botão "+"). `CreateAnalysis.tsx` ficou sem uso |
| `MyAnalyses` | `/biblioteca` | User's analysis dashboard |
| (removida) | `/ver-analise/:id` | Redireciona para o editor da análise (`/analysis-complete/saved/:id`) |
| `Analysis` | `/analise`, `/analise/:id`, `/analysis/saved/:id` | Main editor (tactical field + sidebar) |
| `FullAnalysisPage` | `/analysis-complete/saved/:id` | Full analysis editor (main use) |
| `SharedAnalysis` | `/s/:token` | Public shared view |
| `AdminDashboard` | `/admin` | Admin tools |

Pages behind `ProtectedRoute`: all except `Login` and `SharedAnalysis`.
`/minhas-analises` redireciona para `/biblioteca` (links antigos).
Unknown routes redirect to `/` via the catch-all in [src/App.tsx](src/App.tsx).

### Casca das telas internas

[src/layouts/AppLayout.tsx](src/layouts/AppLayout.tsx) é a moldura das telas novas:
sidebar fixa + topbar com busca opcional (`⌘K` foca o campo). Ele é dono do estado
de colapso — a largura do conteúdo precisa acompanhar a da sidebar, então o estado
**não** pode viver dentro de `Sidebar`. Persistido em `localStorage`
(`zona14_sidebar_collapsed`). Abaixo de `lg` a sidebar vira drawer.

[src/components/layout/Sidebar.tsx](src/components/layout/Sidebar.tsx) segue a
estrutura da referência ElevenLabs. Itens marcados `soon: true` renderizam como
`<button disabled>` em vez de `<Link>` — navegar para uma rota inexistente cairia
no catch-all e voltaria para a home, o que confunde.

`AnalysisLayout` + `Header` (antigos) continuam servindo as telas de análise.

### Menu da conta (`Z14Shell`), Guia e Minha conta

O menu tem três itens ([AccountMenu](src/components/account/AccountMenu.tsx)): **Guia do Zona 14** (`/guia`),
**Minha conta** (`/conta`) e **Sair** (embaixo). É o mesmo componente em dois formatos, ambos dentro do `Z14Shell`:

- **Desktop**: balão que abre na foto do perfil (canto inferior da coluna de ícones); fecha com clique fora e Esc.
- **Celular** (abaixo de `lg`): **gaveta que sai da esquerda** ao tocar na logo do topo (`.z14-drawer*` no
  [shell.css](src/design-system/shell.css)). Fecha com Esc, no fundo escuro, no ✕ e ao navegar; trava a rolagem da página,
  leva o foco para dentro e devolve à logo. Fechada fica com `inert`. O tema e o avatar saíram do topo do celular.
- **Minha conta** ([Account.tsx](src/pages/Account.tsx), abas em `?aba=aparencia|ligas|perfil`): *Aparência* (tema; é o
  único lugar para trocá-lo, a coluna de ícones não tem mais o botão); *Ligas* (marca/desmarca as 41 de `trackedLeagues.ts`, por grupo); *Perfil*
  (foto e troca de senha, via [accountService](src/services/accountService.ts)).
- **Ligas ocultas**: guardamos as **ocultas** (`zona14_home_hidden_leagues_v1`, neste aparelho), então liga nova na lista
  aparece sozinha. A Home só filtra na tela (`filterHiddenLeagues`), sem gastar consulta; se tudo some, avisa e leva a
  `/conta?aba=ligas`. Regras em [leaguePrefs.ts](src/utils/leaguePrefs.ts); `npm run test:account`.
- **Foto**: sobe para o bucket `zona14` (mesmas regras das imagens de anotação, 5 MB) e a URL vai em
  `user_metadata.avatar_url`; sem migration. **Senha**: `supabase.auth.updateUser({ password })`, mínimo de 8 caracteres.
  ⚠️ Não conferido contra o Supabase real (só com a interface isolada): testar foto e senha com o login de verdade.
- **Guia** ([Guide.tsx](src/pages/Guide.tsx)): texto estático por seção. **Atualize quando uma funcionalidade mudar.**

### Home (`/`) — "Jogos de hoje" e "Análise livre"

Redesenhada em 11/2026 a partir dos wireframes do Lucas (relatório e wireframe v2 em
`Documents/ChatGPT/Zona 14/relatorio-home/`). Usa a casca `Z14Shell` ([src/design-system/](src/design-system/),
design system v1.0, claro/escuro) e o CSS de [home.css](src/design-system/home.css). A Home é o ponto de
partida e tem **dois caminhos** para criar uma análise:

1. **Partida real** — clicar num jogo da agenda cria a análise com a escalação da API
   ([fixtureAnalysisService](src/services/fixtureAnalysisService.ts)).
2. **Análise livre** — botão **"+ Análise livre"** (desktop) / **"+"** (celular) no topo, ao lado da busca.
   Não há botão flutuante nem entrada "Nova" nas barras de navegação (decisão do Lucas).

De cima para baixo ([Home.tsx](src/pages/Home.tsx)):

- **Título** "Jogos de hoje" (sem data e sem contagem). Com a navegação de datas ligada ele acompanha o dia
  ("Jogos de ontem", "Jogos de sáb, 14/11" — `formatDayTitle`).
- **Busca** (topo, centralizada). Hoje é um filtro **local e instantâneo** das partidas do dia
  (`matchesSearch`: ignora maiúsculas e acentos, casa mandante ou visitante). Com
  `TEAM_GAMES_SEARCH_ENABLED` ligado vira **busca por time com jogos de vários dias** (ver "Recursos ocultos").
- **Filtros de situação** (Todos · Ao vivo · Próximos · Encerrados) e **Recolher tudo / Expandir tudo**.
- **Um bloco por campeonato, todos abertos por padrão** ([groupFixturesByLeague](src/utils/leagueDisplay.ts)):
  logo, nome, país e rodada; o cabeçalho é um botão que recolhe o bloco. Os recolhidos são lembrados neste
  aparelho (`zona14_home_collapsed_leagues_v1`); com texto na busca eles abrem para mostrar o que casou.
  Brasileirão primeiro, depois a ordem de `LEAGUE_ORDER`. Cards: [Z14MatchCard](src/design-system/Z14MatchCard.tsx).
  Todos os cards ficam no DOM e só recebem `hidden` (filtro, recolher): o observador de escalações não é refeito.
- **Cartão final "Não achou o jogo?"** e os estados vazios ("Nenhum jogo hoje", busca sem resultado, erro da API)
  oferecem "Criar análise livre".

**Análise livre** ([FreeAnalysisModal](src/components/home/FreeAnalysisModal.tsx); janela no desktop, folha que
sobe no celular). Passo 1: **Um time** (escudo) ou **Confronto** (dois escudos com "×",
[ShieldIcons](src/components/home/ShieldIcons.tsx)). Passo 2: com **um time** basta escolher o time; no
**confronto** tudo é **obrigatório** (para a Biblioteca ficar organizada): times, **campeonato**
(`TRACKED_LEAGUES` agrupada + "Outra competição…" com texto livre), **temporada** e data (horário opcional).

- **Temporada** ([seasons.ts](src/utils/seasons.ts)): Brasil, CONMEBOL, Argentina, seleções e Copa do Mundo de
  Clubes usam o **ano** ("2026"); UEFA, ligas e copas europeias e Liga das Nações usam **"2026/27"** (a temporada
  vira em julho). A lista muda conforme o campeonato; em "Outra competição" traz os dois formatos. A temporada é
  sugerida pela data (hoje, ou a data da partida) até o usuário escolher uma. Análises criadas de um jogo da API
  também recebem temporada (`apiSeasonLabel`).
- **Onde fica a temporada**: coluna `analyses.season` (migration `20261118_01_add_season.sql`). Como o
  `save_analysis_v1` não conhece a coluna, ela é gravada logo depois da criação por
  `analysisService.setSeason` (atualização separada; falhar não derruba a criação) e os salvamentos do editor não
  mexem nela. Sem a migration o app funciona: a temporada só não é guardada nem mostrada. A Biblioteca mostra
  "Campeonato · Temporada" (`competitionLabel`) e a temporada entra na busca.
- **Confronto** → `createAnalysisFromTeams` ([customMatchService](src/services/customMatchService.ts)): campo
  **vazio** e o **elenco completo** dos dois times em `homeSubstitutes`/`awaySubstitutes`
  ([squadToBench](src/utils/squadToBench.ts)). O usuário escolhe os titulares clicando no jogador.
- **Um time** → `createAnalysisFromTeam`: o time ocupa o lado "casa" (campo vazio + elenco completo) e o lado
  visitante nasce **sem nome**. É assim que as telas a reconhecem: `isSingleTeam(awayTeam)`
  ([singleTeam.ts](src/utils/singleTeam.ts)). Nela não há **nada do adversário**: sem placar, sem coluna nem troca de
  time, sem segundo escudo nos cartões, na prévia, nos perfis e em `/s/:token`. O campo continua inteiro.
- **Campeonato de um time só**: `apiFootballService.getTeamCompetition` (`/leagues?team=…&current=true`, uma consulta,
  cache de 7 dias; funciona no plano gratuito) + `mainCompetition` ([teamCompetition.ts](src/utils/teamCompetition.ts)):
  liga nacional antes do estadual e das copas; seleções ficam com a competição acompanhada mais recente; amistosos por
  último. Se a API falhar, a análise é criada sem campeonato.
- **Busca de times** (`TeamPicker`): [useTeamSearch](src/hooks/useTeamSearch.ts) espera 250 ms e exige 3 letras;
  `apiFootballService.searchTeamOptions` custa **uma consulta nas 3 primeiras letras** e reaproveita o resultado
  para qualquer termo mais longo, com cache de 7 dias. Só contam times cujo **nome** contém o termo. "Brasil",
  "Alemanha" etc. também pesquisam o nome em inglês (`teamSearchAliases`). Elencos ficam em cache por 24 h.

**Tutorial do primeiro acesso** ([HomeTour](src/components/home/HomeTour.tsx)): 2 balões sobre a Home de verdade
(estilo monday.com): um jogo ("Comece por um jogo") e a análise livre ("Ou crie do zero"), com "1 de 2", "Pular",
"Próximo"/"Entendi", ✕ e Esc. Aparece **uma vez por aparelho** (`zona14_home_tour_v1` no `localStorage`) depois que a
agenda carrega; sem jogos, só o passo 2. O botão de ajuda da barra lateral (`Z14Shell onHelp`) o abre de novo.

**Recursos ocultos até o lançamento** (dependem do plano pago da API-Football; o Lucas vai migrar o plano no
lançamento). Ficam prontos e desligados em [agendaDates.ts](src/utils/agendaDates.ts); para ativar, trocar para
`true` **as duas constantes juntas**:

- `AGENDA_DATE_NAVIGATION_ENABLED` — faixa com os últimos 7 dias ([DayStrip](src/components/home/DayStrip.tsx)) +
  calendário de até 6 meses atrás. O título acompanha o dia. Limites em `agendaBounds()`. A seleção é `null`
  enquanto segue "hoje" (a tela vira o dia sozinha à meia-noite). Datas são sempre texto `AAAA-MM-DD`; use só
  `addDays`/`addMonths`.
- `TEAM_GAMES_SEARCH_ENABLED` — busca por time com jogos de vários dias
  ([TeamGames](src/components/home/TeamGames.tsx)): ao digitar 3+ letras aparecem os **times encontrados** (com o
  país, porque "atletico" é mais de um clube) e, embaixo, os últimos jogos do time escolhido agrupados por dia, mais
  o jogo de hoje. Clicar num jogo cria a análise como na agenda. Usa `apiFootballService.getTeamFixtures`
  (`/fixtures?team=…&last=15`, filtrado pelas competições acompanhadas, cache de 30 min). **O plano gratuito bloqueia
  `last`**: o erro vira um aviso com "Tentar novamente". Com a constante desligada o placeholder é "Buscar equipe
  nos jogos de hoje"; ligada, "Buscar um time para ver os jogos dele".
- Ainda não há marcação de "dias com jogos" no calendário (exigiria uma consulta por dia).

**Amistosos internacionais (liga 10).** Não entram todos os jogos que a API traz (centenas, com
U17/U19/U23 e seleções pequenas): [trackedFixtures.ts](src/utils/trackedFixtures.ts) só deixa passar
a partida se (1) as **duas** equipes forem seleções **principais** — nome sem sufixo U\d\d, W/Women,
Olympic, B, II (`isMainNationalTeam`) — e (2) **pelo menos uma** estiver nos 70 países de
[friendlyNations.ts](src/data/friendlyNations.ts) ("paises amistosos.txt" do Lucas, 10/11/2026).
O casamento é pelo **nome em inglês da API** (`apiNames`), já conferido: "USA", "Türkiye",
"Czechia", "Bosnia & Herzegovina", "Rep. Of Ireland", "Cape Verde Islands", "Congo DR", etc. Amistosos
femininos (liga 666) não estão na lista de competições. O filtro vale em `getDayFixtures` (recorte
`tracked`); as outras competições não são afetadas. Para mudar a lista de países, edite o arquivo.

**Copas nacionais** (Copa do Brasil, FA Cup, EFL Cup, Copa del Rey, Coppa Italia, DFB-Pokal, Coupe de France,
Copa Argentina): a partida só entra se **pelo menos um** dos times for da **1ª divisão do país**
(`isRelevantCupFixture` em [trackedFixtures.ts](src/utils/trackedFixtures.ts)). Corta os jogos de 3ª divisão
das fases iniciais e poupa as consultas de escalação. A lista de copas → 1ª divisão está em
[nationalCups.ts](src/data/nationalCups.ts); os clubes, em
[topDivisionClubs.ts](src/data/topDivisionClubs.ts), **gerado** por `node scripts/generate-top-division-clubs.mjs <temporada>`
(7 consultas, só quando se roda o script; o app não chama a API para isso). ⚠️ **A lista atual é da temporada
2024** (o plano gratuito só libera 2022–2024): clubes promovidos depois não constam e seus jogos de copa ficam de
fora, a menos que o adversário seja de 1ª divisão. **Regerar com a temporada atual depois de migrar o plano** e a
cada virada de temporada. Sem lista para a copa, ou sem ID de time na resposta, o jogo passa (na dúvida, mostra).
Teste: `scripts/cup-filter.test.mjs`.

**Ligas.** Só aparecem as competições de [trackedLeagues.ts](src/data/trackedLeagues.ts) — as 41 da
planilha "ligas zona 14.xlsx" do Lucas (11/2026), com ID da API-Football, nome em português e grupo.
A **ordem do arquivo é a ordem na tela** (Brasil, CONMEBOL, UEFA, FIFA, ligas europeias, Argentina,
seleções). Cuidado com os IDs: "Eliminatórias da Copa" são 7 competições (uma por confederação,
29–34 e 37), "Copa das Nações da Oceania" é 806 (36 é a eliminatória da Copa Africana, fora da lista),
"Amistosos de seleções" é 10 (667 é amistoso de clubes, fora). A tela de configuração, no futuro, deixa
o usuário adicionar/remover: o ponto único a trocar é esse arquivo (o serviço guarda o dia **sem**
filtro, então trocar a lista não custa consulta). Sem nenhum jogo no dia, a tela diz "Não há nenhum
jogo hoje." e sugere "Criar partida".

**Requisições (o ponto central do desenho).**

- **Uma consulta por dia**: `apiFootballService.getDayFixtures(date, 'tracked' | 'all')` faz
  `/fixtures?date=…&timezone=America/Sao_Paulo` e guarda a resposta **completa** em
  `zona14_agenda_fixtures_v4_<data>`. A Home lê o recorte `tracked`; o recorte `all` (todas as
  ligas) fica disponível para a futura tela de configuração. Voltar para um dia já visto não gasta nada.
- **TTL por dia**: hoje 2 min (jogo ao vivo/perto de começar, só nas ligas acompanhadas) ou
  15 min; dia futuro 1 h; dia passado **7 dias** quando todas as partidas estão em estado final
  (`isFixtureSettled`), senão 15 min. Só os 6 dias mais próximos de hoje ficam em cache.
- Não há pré-carregamento de dias vizinhos nem consulta ao digitar. A releitura de 1 min só
  vale para hoje e o cache decide se vira consulta.
- **Plano gratuito da API (verificado em 09/11/2026, plano Free, 100/dia).** `date` só aceita
  **de hoje até hoje+2**; qualquer outra data devolve `errors.plan` ("Free plans do not have
  access to this date, try from … to …"). Também bloqueados: `next`, `last` e `season` atual.
  Ou seja, **recuar datas na Home só funciona em plano pago**. O erro vira
  `FootballPlanError` ([footballRequestQueue.ts](src/services/footballRequestQueue.ts)); o
  intervalo liberado é aprendido uma vez por dia (`zona14_football_plan_window_v1`) e as
  demais datas fora dele **nem chegam a consultar**. "Tentar novamente" esquece o intervalo
  (`forgetPlanWindow`), útil depois de trocar de plano. Hoje nunca é barrado de antemão
  (perto da meia-noite o "dia da API" é UTC). A tela explica o limite e oferece "Voltar para hoje".
- Escalações confirmadas: `useFixtureLineups` só consulta `/fixtures/lineups` de jogos `NS`
  que começam em até 60 min e apenas para cards visíveis (observador sem `root`: a rolagem é
  da página). Falhas tentam de novo após 1 min; negativos após 5 min. A tag só aparece antes
  do início do jogo. O modal não consulta escalações.
- **Cota** (100/dia no Free): se acabar (HTTP 200 com `errors.requests`),
  `footballRequestQueue` interrompe novas chamadas até 00:00 UTC (21h de Brasília), mantém a
  última lista em cache e, sem cache, explica o motivo na tela. A fila também serializa as
  chamadas, compartilha o orçamento por minuto entre abas (Web Locks) e trata 429/`rateLimit`.
- Estado da tela: `useDayFixtures` ([hook](src/hooks/useDayFixtures.ts)) guarda o resultado com a
  chave `data|escopo|tentativa`; "carregando" é derivado (não há `setState` síncrono no efeito)
  e só troca de lista quando algo visível mudou (`sameFixtures`).

**Testes**: `npm run test:agenda` cobre datas/limites, agrupamento, busca, o cache por dia, o
intervalo do plano, a lista de competições, a busca de times, o elenco como reservas, as temporadas por campeonato, os jogos de um time (busca oculta), a temporada na Biblioteca e as regras antigas da agenda. Layout e interação foram conferidos no Edge
headless (CDP) com a Home real — veja "Verifique mudança visual com screenshot".

### Tela de visualização (removida em 11/2026)

`ViewAnalysis` foi apagada. `/ver-analise/:id` redireciona para o editor da mesma análise
(`/analysis-complete/saved/:id`), para links antigos não caírem na Home. A leitura pública continua em `/s/:token`.

### Key Services

- **[src/services/analysisService.ts](src/services/analysisService.ts)** — All Supabase CRUD: create/read/update analyses, boards, sharing tokens, background colors
- **[src/services/apiFootballService.ts](src/services/apiFootballService.ts)** — Player search, squad lookup, fixture/lineup data from API-Football
- **[src/services/searchService.ts](src/services/searchService.ts)** — Multi-type search (players, teams, coaches, matches, tags) combining API-Football and Supabase
- **[src/services/fixtureAnalysisService.ts](src/services/fixtureAnalysisService.ts)** —
  `createAnalysisFromFixture()` cria uma análise a partir de um jogo da API-Football,
  já com a escalação real. Devolve `usedRealLineups: false` quando a API ainda não
  publicou a escalação (o caso normal para jogos distantes) — a análise é criada
  mesmo assim, com o time padrão, e a Home avisa o usuário.
- **[src/utils/lineupToPlayers.ts](src/utils/lineupToPlayers.ts)** — converte o
  `grid` ("linha:coluna") da API-Football em posições percentuais no campo **horizontal**:
  `lineupToPlayers(lineup, 'home' | 'away')` gira a formação (mandante à esquerda, sentido
  horário; visitante à direita, anti-horário). Teste: `npm run test:lineup`.
  ⚠️ A mesma lógica está duplicada inline em
  [src/pages/Analysis.tsx](src/pages/Analysis.tsx) (`convertLineupToPlayers`);
  unificar quando essa página for mexida.

`apiFootballService.getUpcomingFixtures()` alimenta o painel "Próximos jogos".
Faz **uma** chamada e filtra no cliente por `PRIORITY_LEAGUES`, porque a API não
aceita várias ligas por requisição e a cota do plano gratuito é baixa. Cache de
30 min em `localStorage`.

### State Management

Two React Contexts in [src/contexts/](src/contexts/):
- `AuthContext` — Supabase session/user, persisted across refreshes
- `ThemeContext` — Toggle between default and dark themes, stored in `localStorage` key `analysis_theme`

### Highlights Modal

`src/components/HighlightsModal.tsx` — draggable + resizable floating video player.

- Draggable by the title bar (mousedown/mousemove/mouseup on `window`)
- Resizable from right, bottom, bottom-right, bottom-left edges
- Min size 340×220, default 720×460, centered on mount
- YouTube embed via `https://www.youtube.com/embed/{id}?autoplay=1`
- `zIndex: 9999` — floats above all analysis UI

Since 11/2026 the editor (`FullAnalysisPage`) **no longer shows the Highlights button**
(Lucas asked to remove it). `FullAnalysisPage` still reads `videoUrl` from `events._meta`
and writes it back on save, so the link is not lost. `Header` keeps the `videoUrl` /
`onHighlightClick` props for other screens.

This is the playback path for analyses created during the Copa; keep it working.

### Header & Navigation

`src/components/Header.tsx` — global fixed header (`h-10 lg:h-16 = 40/64px`).

- `videoUrl?: string | null` + `onHighlightClick?: () => void` — shows ▶ Highlights button
- Menu items are declared in the `menuItems` array (Criar Análise, Minhas Análises)

`src/layouts/AnalysisLayout.tsx` — wraps analysis pages, passes `videoUrl`/`onHighlightClick` through to Header.

### Utilities

- **[src/utils/logoUrl.ts](src/utils/logoUrl.ts)** — `getProxiedLogoUrl()` routes `media.api-sports.io`
  logos through the `api/proxy-logo.js` Vercel Function (in dev, through the `/api-football-media`
  Vite proxy). Consumed by `TeamLogoImage`.
- **[src/utils/playerCoordinates.ts](src/utils/playerCoordinates.ts)** — player positioning helpers

### Tactical Field

The interactive field is implemented in [src/components/SoccerField.tsx](src/components/SoccerField.tsx) and [src/components/TacticalField.tsx](src/components/TacticalField.tsx). Player positions and drawing coordinates are stored as **percentages** (0–100) relative to field dimensions, calculated with the `useFieldDimensions` hook in [src/hooks/useFieldDimensions.ts](src/hooks/useFieldDimensions.ts).

### Styling — design system v1.0 (Vidro, 12/2026)

**Fonte da verdade: [docs/design-system.html](docs/design-system.html).** Abra no navegador antes de mexer em
qualquer tela. Cada componente tem uma versão só, todo valor vem de um token. A implementação:

| Arquivo | O que tem |
|---|---|
| [src/design-system/ds.css](src/design-system/ds.css) | tokens (cópia do documento) e os componentes `z-*`: `z-btn` (primary/secondary/ghost/danger/danger-soft; `sm` 32 · 40 · `lg` 48; largura total com `full`, não `block`), `z-ibtn`, `z-input`/`z-search` (44 · `sm` 36), `z-seg` (único controle de abas), `z-chip`, `z-badge`, `z-scene`, `cr`/`z-avatar`/`z-logo`/`z-num` (forma-mãe 30%), `z-row`, `z-match`/`z-league`, `z-card`, `z-menu`, `z-tip`/`z-tour`, `z-modal` (+ `z-modal-layer`, `z-scrim`; 420/700/960, folha < 640), `z-toast`, `z-alert`, `z-empty`, `z-skel`, `z-spin`, `z-tools`/`z-tool`, `z-colors`/`z-swatch`, `z-pbar`, `z-switch`/`z-check`/`z-radio`. Também a **ponte** `--z-*` (nomes antigos → tokens novos): não use em código novo. |
| [src/design-system/shell.css](src/design-system/shell.css) | casca: coluna de ícones de vidro (68 px), topo com busca, gaveta e navegação de baixo no celular |
| `home.css`, `account.css`, `editor.css` (mesma pasta), `library.css`, `profile.css`, `TacticalField.css` | só o layout específico de cada tela, sempre com tokens |
| [tokens.css](src/design-system/tokens.css) | canais RGB para as escalas antigas do Tailwind (`gray-*`, `lime-*`...), com valores aproximados da paleta nova. Telas Tailwind devem usar as cores `z-*` (`bg-z-glass`, `text-z-text-2`, `border-z-edge`) |

- **Superfícies**: fundo `--bg` com manchas de luz verde (no `<html>`); painéis de vidro `--glass` (`z-glass`);
  menus e janelas `--pop` (`z-pop`). Nunca vidro sobre vidro: dentro do painel use `--fill`.
- **Lima é ação**: o que se clica e o que está ativo. "Ao vivo" é lima, não vermelho. Perigo/aviso: `--danger`/`--warning`.
- **Fontes**: Manrope na interface; **Inter só no campo** (número e nome da peça). Escala `--fs-*` (11/12/13,5/15/18/24/34).
- **Raios**: 6 · 10 · 12 · 16 · 22 e 30% (forma-mãe). O Tailwind foi remapeado: `rounded-sm` 6, `md` 10, `lg` 12, `xl` 16, `2xl` 22, `rounded-shape` 30%.
- **Camadas**: `--z-sticky 10`, `top 20`, `rail 30`, `pop 40`, `modal 50`, `toast 60`, `tip 70` (Tailwind `z-layer-pop`, `z-layer-modal`...: sem o prefixo colidiria com os componentes). Nada fora disso.
- **Breakpoints**: < 640 celular (janelas viram folha), 640–1023 tablet (gaveta, editor no layout do celular), ≥ 1024 desktop.
- **Área de toque**: não há mais regra global de 44 px. Use a classe `z-hit` (área invisível de 44 px) quando precisar.
- **Avisos**: um `<Z14Toaster>` global em `App.tsx` (não ponha outro `<Toaster>` nas páginas). No celular, a tela da
  partida sobe os avisos com `--z-toast-bottom`.
- **Logo**: o favicon (`docs/favicon verde.png` → `public/zona14-logo.png`, `favicon.*`), via `<Z14Logo size={...} />`.

### Deployment

Deployed to Vercel. Config in [vercel.json](vercel.json) rewrites all routes to `/index.html` for SPA routing. Build output is `dist/`.

### Tela de edição (`FullAnalysisPage` + `FullAnalysisMode`)

**A parte mais delicada do app.** Arrastar jogador, desenhar seta e retângulo
funcionam bem em desktop e mobile — foram muito trabalhados. Mexa com cuidado e
sempre compare o baseline de lint acima.

Layout do desktop (redesenho de 11/2026, "versão A" escolhida pelo Lucas no relatório
`Documents/ChatGPT/Zona 14/relatorio-partida/`). O mobile tem um branch próprio, `if (isMobile)`
(ver "Celular" logo abaixo):

- **Cabeçalho** ([Header.tsx](src/components/Header.tsx)): cápsula com campeonato | time, placar,
  time | data (campeonato e data só a partir de `xl`). Grade `1fr / auto / 1fr`: o placar fica no
  centro exato. À direita, via `actions` do `AnalysisLayout` (só `lg+`): **Baixar, Compartilhar,
  Salvar** e o X. Sem logo do Zona e **sem botão Highlights** nesta tela (decisão do Lucas): o
  `videoUrl` de `events._meta` continua sendo lido e regravado no salvamento, só não há botão.
- **Colunas dos times** ([TeamRosterPanel](src/components/analysis/TeamRosterPanel.tsx)), largura
  `clamp(184px, 13vw, 232px)`: escudo + nome (notas do time), botão de recolher no canto; "Em campo" com o olho
  (ocultar time no campo) ao lado, técnico, "Banco". Recolhida, o botão de expandir fica abaixo do escudo e o olho some. Número em quadrado arredondado ([PlayerBadge](src/components/analysis/PlayerBadge.tsx)),
  tracejado no banco. **Sem formação e sem indicativos de gol/cartão/assistência** (decisão do Lucas);
  só o ícone de anotação. Clique simples no banco ainda põe o reserva em campo (comportamento antigo).
- **Barra acima do campo**, alinhada à largura do campo: abas de cena em pílula (`AnalysisTabs`, só
  `lg+`; no celular continuam sem moldura), ferramentas no centro
  ([FullAnalysisToolbar](src/components/FullAnalysisToolbar.tsx)) e, à direita delas, a fileira de
  cores da ferramenta de desenho ativa (`DrawingColorPill`). Não há linha de dicas.
  Abas à esquerda, ferramentas à direita; as cores da ferramenta ativa abrem logo abaixo da barra (só o texto "Cor", largura fixa). Com muitas cenas as abas rolam na horizontal (roda do mouse também) e aparecem setas < > ao lado, desativadas na ponta; o **+** fica fora da área que rola. O fundo da aba ativa é um único bloco que desliza até a aba escolhida. Excluir cena abre uma janelinha interna ancorada na aba (Cancelar/Excluir), não confirm() do navegador.
- **Borracha** (11/2026): círculo (1,5x o tamanho da bola) que segue o ponteiro e fica vermelho sobre um desenho; clicar apaga **todo desenho que o círculo encosta** (setas, retângulos, linhas, elipses por dentro ou pela beirada, textos). Cálculo em [eraserHit.ts](src/utils/eraserHit.ts) (
pm: `node --test scripts/eraser-hit.test.mjs`); o clique é tratado no contêiner do campo, não em cada desenho.
- **Desfazer** (Ctrl+Z e botão na barra; no celular, botão na folha de ferramentas): pilha em FullAnalysisPage com o inverso de cada criação/exclusão de seta, retângulo, linha, círculo e texto; borracha que apaga vários = um passo; mover/editar não entra; zera ao trocar de cena.
- **Círculo/elipse** desenhado: o clique é um canto da caixa e o ponteiro o canto oposto (elipse inscrita; **Shift** = círculo perfeito). Tem **só o fundo** (cor do desenho a 20%), sem borda.
- **Seta/linha vinculada ao jogador**: a seta ou linha com uma **ponta (início ou fim)** sobre uma peça (raio de 0,7x o tamanho da peça; cada ponta é do jogador mais próximo, [playerLinks.ts](src/utils/playerLinks.ts), `npm run test:links`) anda inteira junto quando a peça é arrastada. Se a outra ponta está sobre **outro** jogador (um passe entre dois), arrastar um deles move só a ponta dele (`onShiftArrow`; sem esse callback a seta anda inteira). **Todos os desenhos ficam abaixo das peças** (camada z-30 contra z-40): no modo de desenho as peças não interceptam o ponteiro, então o traço começa por baixo delas; só o campo de texto, ao digitar, fica por cima. O vínculo **não é gravado**: é calculado ao começar o arrasto (então vale para análises antigas) e aplicado ao soltar via `onMoveArrow`/`onUpdateDrawing`; durante o arrasto o `TacticalField` só desenha o deslocamento. Mover o desenho sozinho não afeta o jogador. Guardado como `circle` com `radius` (ao longo do comprimento do campo) e `radiusY` opcional (desenhos antigos sem ele continuam círculos; ver `ellipseRadii`).
- **Bola**: [SoccerBall.tsx](src/components/icons/SoccerBall.tsx) (bola tradicional no campo e ícone da barra).
- **Sair sem salvar** ([useLeaveGuard](src/hooks/useLeaveGuard.ts) + [UnsavedChangesModal](src/components/UnsavedChangesModal.tsx)):
  com alterações, "Voltar" abre Descartar / Voltar / Salvar. O "voltar" do navegador também: como o `BrowserRouter` não
  tem bloqueio, há uma entrada extra no histórico (`z14Guard`) enquanto existe algo não salvo. Fechar a aba usa o aviso
  do navegador. Salvar só sai se o salvamento deu certo; descartar apaga o rascunho. Trocar de cena **não** conta como alteração.
- **Atalhos** ([toolShortcuts.ts](src/utils/toolShortcuts.ts)): V mover, A seta, L linha, R retângulo,
  O círculo, T texto, E borracha, B bola. Ignorados em campos de texto e com janela/menu aberto.
- **Menu do botão direito** ([PlayerContextMenu](src/components/analysis/PlayerContextMenu.tsx)) na
  peça em campo, na linha do elenco ou no botão "..." da linha; toque longo (550 ms) na peça em
  tablets. Em campo: Substituir (submenu com o banco e busca), Retirar do campo, Anotar, Editar.
  No banco: Colocar em campo, Substituir um titular, Anotar, Editar. Teclas S, Del, Enter, N, F2,
  Esc. As ações vivem em `FullAnalysisPage` (`handleSubstitute`, `handleSendToBench` com
  "Desfazer" no aviso, `handlePromoteToStarter`, `openPlayerModal(player, editFields)`); "Editar"
  abre o `PlayerEditModal` com `startEditing` (nome já selecionado). O menu só existe quando `playerActions` é passado
  (o modo leitura e o `Analysis.tsx` antigo não passam).
- **Campo** ([TacticalField.css](src/components/TacticalField.css)): verde-escuro liso do wireframe
  (base `#1c3226`, linhas `#5f8b72`), igual nos dois temas. **Peças quadradas de cantos
  arredondados** (raio 30% em px, para o html2canvas): fundo = "Cor principal" do time, número e
  borda = "Borda + número" (as mesmas cores do editor de cores do time). Número e nome em Inter
  bold, **sem letter-spacing** (com ele o html2canvas abre buracos nos nomes do PNG).
- A **altura manda** e o `TacticalField` preserva a proporção 105x68 — em janela muito larga sobra
  folga nas laterais, é esperado.
- As **abas de cena são renderizadas fora do `TacticalField`** no desktop. Dentro dele elas ligam
  um `pt-12` que come a altura da caixa e o campo encolhe de novo.

**Celular** (abaixo de `lg`; redesenho de 12/2026, "proposta A v2" do relatório
`Documents/ChatGPT/Zona 14/relatorio-partida-celular/`). De cima para baixo: topo com voltar, escudos +
placar à esquerda (tocar no escudo abre a folha do time) e, via `mobileActions` do `AnalysisLayout`,
**Compartilhar** (menu com "Compartilhar link" e "Baixar imagem") e **Salvar** (manual, decisão do Lucas;
[MobileHeaderActions](src/components/analysis/MobileHeaderActions.tsx)); abas de cena em pílulas (toque
longo numa cena: Renomear/Excluir, confirmação dentro do app); campo vertical na largura toda; paleta embaixo.

- **Paleta** ([MobileToolPalette](src/components/analysis/MobileToolPalette.tsx), CSS `.z14-palette*`):
  Mover, Seta, Linha, Área, Círculo, Texto, Borracha, Bola | Desfazer. Tocar numa ferramenta de desenho
  recolhe as outras e abre as 5 cores **dentro da paleta**; escolher a cor fecha **na hora**; tocar no
  campo, em "‹" ou de novo na ferramenta também. A ferramenta ativa mostra um ponto na cor escolhida.
- **Barra do jogador** ([MobilePlayerBar](src/components/analysis/MobilePlayerBar.tsx)): toque simples
  numa peça no modo Mover (`onPlayerTap` do `TacticalField`: soltar a menos de 6 px de onde desceu). Ordem:
  Ao banco, Substituir, Anotar, Biblioteca, Editar. Toque duplo abre a folha do jogador; tocar no campo
  vazio fecha. A folha abre direto na aba certa (`PlayerEditModal initialView`: notes, library, swap).
- **Folha do time** (`TeamNotesModal` com `teamSwitch`, `visibility` e `rosterSlot`): troca de time no
  topo sem fechar, olho (mostrar/ocultar no campo), abas Notas (primeira) · Elenco
  ([MobileTeamRoster](src/components/analysis/MobileTeamRoster.tsx): técnico, em campo, banco com
  "Colocar em campo"/"Substituir titular") · Biblioteca · Editar.
- **Altura das folhas**: o `EntityModalFrame` (até 640 px) sobe até o topo do elemento
  `data-sheet-anchor` (o campo) e, com o teclado aberto (`visualViewport` menor que a maior altura vista),
  ocupa a área visível inteira. `MobileBottomSheet` (banco antigo) ficou sem uso.
- **Página compartilhada** (`readOnly`): os modais de time e jogador mostram **só as notas**, sem abas, e **um clique**
  no jogador (peça ou lista) abre a janela. Jogador sem anotação não abre nada.
- `/s/:token` e o `Analysis.tsx` antigo usam o mesmo branch: sem `mobileActionsInHeader`, Compartilhar e
  Salvar aparecem ao lado das abas; em leitura não há paleta.

**Análises da época do switcher de posse** ([legacyScenes.ts](src/utils/legacyScenes.ts), teste
`npm run test:legacy`). O editor mostra só a posse do mandante (`homePlayersOff` + `awayPlayersDef`,
`homeArrowsDef`, `homeRectanglesDef`, `homeBallOff`). A posse do visitante continua gravada em cada cena
(`awayPlayersOff` + `homePlayersDef`, `awayArrowsDef`, `awayRectanglesDef`, `awayBallOff`), e
`splitLegacyPossession` a mostra como uma **aba própria** ("Posse Palmeiras", "Contra-ataque · Palmeiras"),
montada em memória no editor e em `/s/:token`. Regras que garantem que nada se perde:

- As cenas originais **não são alteradas**: a posse do visitante delas continua no banco. A aba só é criada
  quando essa posse mostra algo que a do mandante não mostra (posição, seta, retângulo, bola da raiz).
- `_meta.possessionSplit: true` impede converter de novo (aba apagada não volta); o editor grava a marca em
  todo salvamento. `_meta.possessionTabs` lista as abas geradas: a bola delas, que não tem coluna por cena,
  é refeita a partir da `away_ball_off` da raiz.
- As fases **ofensivas** do editor antigo (`homeArrowsOff` etc., `Analysis.tsx`) não aparecem no editor, mas
  o `save_analysis_v1` apaga e regrava tudo: `collectHiddenPhases`/`hiddenPhasesFor` as devolvem no
  salvamento. Antes desta correção (11/2026) elas eram apagadas ao salvar no editor completo.

Detalhes que já custaram retrabalho:

- A folga de 4% nas dimensões calculadas do campo vale **só na orientação
  vertical** (mobile). No horizontal o wrapper já chega com a proporção exata.
- `RosterList` usa `shrink-0` na raiz. Com `min-h-0`, como filho de um flex
  column, a lista encolhe abaixo da própria altura e o conteúdo **transborda por
  cima** da lista de baixo.
- O nome do jogador no campo é `fieldDisplayName()`
  ([playerName.ts](src/utils/playerName.ts)): caixa alta, primeiro nome
  abreviado, tarja preta a 40%. **Não truncar e não reduzir a fonte** — todos os
  nomes saem no mesmo tamanho, independente do comprimento.
- O quadrado do número na lista lateral repete as cores da peça em campo
  (`PlayerBadge` no desktop; `RosterList`, usado no celular, recebe `teamBgColor`).
- **Nenhum indicativo de anotação ou evento no marcador do jogador.** No desktop
  as listas laterais mostram só a anotação; gols e assistências aparecem só na
  lista do celular (`RosterList`).
- O **nome do técnico não é editável**: vem sempre da escalação da API-Football
  (`getLineups`), e o valor do banco só vale se a API não responder.
- A coluna do time mostra **escudo acima do nome**, sem contador de jogadores, e
  o nome **não é link** — a anotação coletiva abre pelo botão de notas da barra
  de ferramentas.
- O goleiro é detectado por nome ou camisa 1 em
  [rosterOrder.ts](src/utils/rosterOrder.ts). É heurística: `Player` não guarda
  posição, e geometria não serve porque o goleiro fica no eixo Y no vertical e
  no X no horizontal. Para ficar exato seria preciso persistir o `pos` da
  API-Football numa coluna de `analysis_players`.

**Modais de time, jogador e técnico** (redesenho de 11/2026, "versão A" escolhida pelo Lucas no relatório
`Documents/ChatGPT/Zona 14/relatorio-modal-time/` e `relatorio-modal-jogador/`; comportamento de abertura testado em
`prototipo-abertura-modal-time/`). Os três usam a mesma casca, [EntityModalFrame](src/components/analysis/EntityModal.tsx),
com estilo no [editor.css](src/design-system/editor.css) e cores só dos tokens (valem nos dois temas):

- **Casca**: tamanho do time 960 x 780 (até 24 px de folga); jogador e técnico 700 x 720. Entrada de 200 ms (sobe 8 px,
  98% a 100%), saída de 120 ms (o modal fica no DOM durante a saída; testes usam `waitFor`). Fundo 55% + blur 2 px; o jogador
  aberto por cima do time usa `stacked` (fundo 35%). Até 640 px vira folha de baixo com alça (arrastar fecha, 320/220 ms).
  Movimento reduzido: só fade. O clique no fundo só fecha se começou nele (selecionar texto e soltar fora não fecha).
  O conteúdo da casca usa `useEntityModal` / `useEntityEscape` / `useEntityCloseHandler` ([entityModalContext.ts](src/components/analysis/entityModalContext.ts)).
- **Topo**: degradê da cor do time a 38% ([entityModalStyle.ts](src/components/analysis/entityModalStyle.ts)), legível até com as
  cores claras. Time: escudo 60 px e nome; abas em controle segmentado ([PillTabs](src/components/ui/PillTabs.tsx), `stretch`).
- **Time** ([TeamNotesModal](src/components/analysis/TeamNotesModal.tsx)): Notas (coluna de leitura de 680 px), Biblioteca
  ("Partida atual" primeiro, "Anteriores" depois, escudo do time e do adversário) e Editar (duas fileiras de 16 cores com o código
  da cor, prévia ao vivo do marcador em campo).
- **Jogador** ([PlayerEditModal](src/components/PlayerEditModal.tsx)): foto, número grande, nome e etiqueta do time. O lápis troca o
  número e o nome por campos no lugar (Cancelar/Aplicar). O "⋯" abre um menu (`role="menu"`): Enviar para o banco/campo e
  "Substituir por…", que abre a lista de reservas dentro do modal (foto, busca por nome ou número, voltar). Esc cancela a edição,
  depois fecha o menu ou a lista, depois o modal. Não há mais a janela "Ações do jogador".
- **Técnico** ([CoachNotesModal](src/components/CoachNotesModal.tsx)): o mesmo desenho do jogador, sem número, ações nem Biblioteca.
  Usa o editor rico e **grava a cada alteração** (`onChange`, não mais "Aplicar anotação"). A anotação continua uma string em
  `events._meta.coachNotes`; texto simples antigo é convertido ao abrir e nota vazia volta a ser `''`.
- A janela **"Novo jogador"** (CreatePlayerModal/AddPlayerModal) e todos os botões que a abriam foram removidos; o
  PlayerNotesModal antigo também. Jogadores `isManual` de análises antigas continuam funcionando.

**Anotação com formatação** ([RichTextEditor](src/components/analysis/RichTextEditor.tsx)):
Tiptap/ProseMirror controla documento, seleção, atalhos e histórico. O formato
salvo continua HTML sanitizado, compatível com as análises anteriores. Não
reintroduzir `execCommand`, `innerHTML` no editor vivo ou `Range` do DOM para
guardar posições de inserção: essa combinação fazia a lista subir para o H1.

- Abre no modal da equipe, com as abas Notas, Biblioteca e Editar. O módulo do
  editor é carregado sob demanda, ao abrir o modal. Não há botão nem linha de atalhos:
  o texto do editor vazio ensina o "/" (cada modal tem o seu, via `placeholder`).
- H1–H3, listas, negrito, desfazer/refazer, `/img` com título obrigatório e
  `/nome-do-jogador`. Imagens e jogadores são nós do documento.
- Use `npm run test:notes` para a suíte de regressão no Edge com digitação real.
  O Vite de testes é isolado, em porta livre, com upload simulado e sem acesso
  ao banco. As fixtures não são rotas do aplicativo.
- Implementação e comportamento detalhados em [docs/notes-editor.md](docs/notes-editor.md).

> 🔒 **Todo HTML de anotação passa por `sanitizeNoteHtml`**
> ([sanitizeHtml.ts](src/utils/sanitizeHtml.ts)) antes de ir para
> `dangerouslySetInnerHTML`. Ele é renderizado na página pública `/s/:token`,
> então um `onerror` colado no editor rodaria no navegador de quem abrisse o
> link. A limpeza percorre **os filhos antes do próprio nó** — de cima para
> baixo, os filhos promovidos ao desembrulhar uma tag proibida escapam sem
> limpeza. Não inverta essa ordem.

### Storage de imagens

Bucket **`zona14`** no Supabase Storage, público (leitura liberada pela URL, o
que a página compartilhada precisa). Upload em
[storageService.ts](src/services/storageService.ts), caminho
`analyses/<user_id>/<arquivo>` — as policies conferem a segunda pasta contra o
`auth.uid()`.

### Migrations pendentes de execução

Estão no repo mas **o Breno precisa rodar no SQL Editor do Supabase**. O app
degrada de forma controlada sem elas, então não trate ausência como bug:

| Migration | Sem ela |
|---|---|
| `20260731_add_competition.sql` | coluna "Campeonato" fica vazia; `getMyAnalyses` detecta e refaz a query sem o campo |
| `20260801_field_texts_and_rich_notes.sql` | anotação com formatação **não é salva**; tabela `analysis_field_texts` não existe |
| `20260801_storage_policies.sql` | upload de imagem falha com violação de RLS |
| `20261118_01_add_season.sql` | a temporada da análise ("2026", "2025/26") não é guardada nem mostrada na Biblioteca |

### Pendências abertas

1. **Ferramenta de texto no campo** — último item da tela de edição. O botão e o
   tipo `text` em `ToolType` existem, mas **sem comportamento**. A tabela
   `analysis_field_texts` já está na migration; falta o clique criar, arrastar
   para reposicionar, a borracha apagar, e a leitura/escrita no `analysisService`.
2. **Rotacionar `VITE_API_FOOTBALL_KEY`** — exposta no histórico do git e no
   bundle do cliente. ⚠️ Verificado em 31/07/2026: o repositório
   `brenosousaf13/analisefutebol` **ainda é público** — o Breno pediu instruções
   para fechá-lo mas não confirmou ter feito. Conferir antes de assumir.
3. **Proxy serverless da API-Football** — hoje o browser chama a API direto,
   então qualquer `VITE_*` é pública por construção. O molde é
   `api/proxy-logo.js`.
4. **Migrar as anotações antigas** — os campos de fase ofensiva/defensiva para a
   anotação única. O Breno quer fazer isso junto, não automaticamente.
5. **Unificar `lineupToPlayers`** — a mesma lógica está duplicada inline em
   `Analysis.tsx` (`convertLineupToPlayers`).

### Removed: Copa do Mundo 2026

The Copa hub (`/copa`, team and player pages, TheSportsDB integration, YouTube highlight
auto-fetching) was removed after the tournament ended. Recover from git history if needed —
the last commit containing it is tagged `copa-2026`.

Deliberately kept, because existing analyses depend on them:
`HighlightsModal`, the `events._meta` → `videoUrl` read path, and the Header highlights button.

The `copa_highlights` Supabase table was **not** dropped and the `VITE_THESPORTSDB_KEY` /
`YOUTUBE_API_KEY` env vars were **not** deleted from Vercel — both are now unused.


## Perfis de time e de jogador (`/time/:ref`, `/jogador/:ref`)

Reúnem as análises do usuário sobre um time ou um jogador (proposta A dos relatórios em
`Documents/ChatGPT/Zona 14/relatorio-perfil/`). Acesso: nomes clicáveis na prévia da Biblioteca e a faixa
"Perfis" que aparece na Biblioteca quando a busca casa com um time ou um jogador anotado.

- Regras puras em `src/utils/profileModel.ts` (`npm run test:profile`); dados em `src/services/profileService.ts`.
- **Identidade do time**: id da API tirado do escudo (`/time/1062`); sem escudo da API, o nome (`/time/Nome`).
  **Do jogador**: id da API (`/jogador/9008`); criados à mão por nome dentro do time (`/jogador/manual?nome=…&time=…`).
- Time: abas Análises (grade/lista, sem miniatura na lista), Jogadores (só "Todos | Com anotação" + busca, cartões
  com partidas e anotações em duas linhas, agrupados pela posição do elenco da API) e Mídias. O clique numa
  análise abre a **mesma prévia da Biblioteca** (`PreviewPanel`), com `sideOf`: só a nota coletiva e os jogadores
  anotados do lado do time.
- Jogador: só as partidas em que ele **esteve em campo em pelo menos uma cena** (`type = 'field'`); a linha abre no
  lugar com a anotação formatada e os campinhos de cada cena, ele marcado só com contorno lima.
- Cabeçalhos: país, técnico, idade, nacionalidade e posição vêm da API (`getTeamInfo`, `getTeamCoaches`,
  `getSquad`, `getPlayerProfile`). País, nacionalidade e posição do jogador ficam guardados **sem prazo** (a idade
  é recalculada pela data de nascimento); técnico e posições do elenco, **60 dias**, em chaves próprias do perfil
  (`zona14_profile_coach_v1_`, `zona14_profile_positions_v1_`; o elenco para criar análises segue com 24 h).
  Se a API falhar, fica o último resultado guardado; se nunca carregou, a informação some. Nada derruba a tela.

## Biblioteca (`/biblioteca`)

Tela única de consulta do acervo: **partidas** (análises), **mídias** e **anotações de jogadores**.
Especificação e wireframes: `Documents/ChatGPT/Zona 14/biblioteca-referencias/`.

- Página: `src/pages/Library.tsx`. Componentes em `src/components/library/` (estilos em `library.css`, só variáveis `--z-*`).
- Regras puras (montar itens, filtrar, ordenar, agrupar, endereço, preferências): `src/utils/libraryModel.ts`.
  Testes: `npm run test:library`. Links de vídeo: `src/utils/mediaEmbed.ts` (YouTube e Vimeo, tocados em `<iframe>`).
- Dados: `src/services/libraryService.ts`.
  - **Partidas** vêm de `analysisService.getMyAnalyses`.
  - **Anotações** NÃO são uma tabela: são as notas dos jogadores (`analysis_players.note`) de cada análise, uma por
    (análise, jogador, lado). Para editar, abre-se a análise. Não há exclusão pela Biblioteca.
  - **Mídias** usam a tabela `library_media` (migration `20261117_01_library_media.sql`). Sem a migration a tela
    funciona: a aba Mídias fica vazia com aviso. Imagens vão para o bucket `zona14` (mesmas regras das notas, 5 MB).
- Estado no endereço: `q`, `tipo`, `time`, `jogador`, `competicao`, `item`. Ordem, agrupamento e grade/lista ficam no
  `localStorage` (`zona14_library_prefs_v1`).
- Prévia de partida lê `analyses`, `analysis_boards` e `analysis_players` sem chamar `getAnalysis` (que grava "último acesso").
- Excluir uma partida também tira da Biblioteca as anotações escritas nela; as mídias ligadas só perdem a ligação.
- Abas: o `PillTabs` dos modais (o fundo da aba ativa desliza) e o conteúdo entra com `z14-entity-fade`.
- Cartão de partida: "Competição · data" (`MatchMeta`); se não couber, a competição encurta e a data fica inteira.
  Cartão de jogador: foto em cima, nome na linha de baixo. Análise sem campeonato salvo mostra só a data; ao salvar no
  editor, o campeonato informado pela API passa a ser gravado.
- "Novo > Análise de partida" (e "Nova análise" nas telas vazias) leva para a Home, que é onde a análise nasce. `NewAnalysisModal` ficou sem uso.
