# Anotações coletivas

O editor usa Tiptap/ProseMirror. O documento, a seleção, as regras de Markdown e
o histórico pertencem ao editor. O React recebe snapshots em HTML para manter
compatibilidade com `home_note_html`, `away_note_html`, rascunhos e biblioteca.

## Correção estrutural

O editor anterior combinava `execCommand`, `Range.deleteContents`, alterações
manuais no DOM e um efeito que repunha `innerHTML` a partir do HTML sanitizado.
As representações deixavam de coincidir depois de Enter e formatação de bloco.
Foi reproduzida a sequência `# Título`, Enter, `- Primeiro item`, que produziu
`<h1><ul><li>Primeiro itemTítulo</li></ul></h1>`.

Agora as mudanças são transações sobre um documento com schema. Um título e
uma lista são blocos distintos. Um jogador é um nó inline atômico; a imagem com
legenda é um bloco atômico. Nenhum deles depende de posições de DOM guardadas
entre digitação, atualização do React ou upload.

## Comportamentos

- `#`, `##` e `###` seguidos de espaço criam H1–H3.
- Enter no fim do título cria um parágrafo. `- ` ou `* ` inicia lista nesse
  parágrafo. Enter em item vazio sai da lista; Tab/Shift+Tab altera o recuo.
- Backspace no primeiro item remove o bullet antes de juntar com um bloco
  anterior. Backspace após um atalho automático desfaz a conversão.
- `**texto**` e Ctrl/Cmd+B aplicam negrito; Ctrl/Cmd+Z e os atalhos de refazer
  usam o histórico do documento, incluindo imagens e vínculos de jogadores.
- `/nome-do-jogador` oferece sugestões com navegação por teclado.
- `/img` e imagens coladas/arrastadas exigem título. Cancelar preserva o texto;
  falhar o envio preserva a legenda para tentar novamente.
- Ranges de inserção assíncrona são bookmarks de seleção mapeados pelas
  transações. Um documento externo substituído invalida o bookmark e reinicia
  o histórico; a resposta de um upload antigo não pode entrar em outra nota.
- O HTML continua sanitizado ao ler, colar e emitir. Títulos de imagem e rótulos
  de jogadores são texto, e as imagens antigas sem legenda permanecem legíveis.

## Verificação

`npm run test:notes` inicia um Vite isolado em porta livre, abre o Edge headless
com perfil temporário e usa CDP para digitação e seleção reais. Nenhuma rota de
teste entra no aplicativo. A fixture usa o modal e o editor reais, com upload
substituído no servidor de testes, sem gravar no Supabase.

O caminho do navegador pode ser substituído por `NOTES_BROWSER`. Opcionalmente,
`NOTES_SCREENSHOTS` recebe a pasta onde salvar capturas de desktop/celular.

A suíte cobre a regressão título → lista, edição no meio de blocos, listas
aninhadas, exclusão, seleção, colagem, Unicode/composição, histórico, imagens,
vínculos, carregamento de HTML legado, substituição externa e modo de leitura.
Uploads reais dependem da sessão e das permissões do Storage já existentes.

## Modal do jogador e imagens

O jogador e o técnico usam o mesmo editor, em modais compactos (700 x 720; o do time tem 960 x 780). As notas
individuais continuam em `Player.note`: texto antigo é convertido para HTML
seguro apenas na edição/leitura, sem migration de banco. Nome e número são
atualizados preservando ID e posições próprias de cada fase/cena.

`noteFigureView` acrescenta controles apenas à visualização de edição. Arrastar
a alça no canto inferior direito mantém a proporção; o tamanho é salvo como
porcentagem validada em `data-note-width`. A legenda pode ser editada por clique,
confirmada com Enter/desfoque e cancelada com Escape. Legendas vazias são
recusadas, e redimensionamento/alteração de legenda participam do histórico.
As telas de leitura não exibem controles de edição.

A biblioteca individual agrupa registros por ID do jogador e análise, remove
repetições entre fases/cenas e restringe ambas as consultas ao proprietário
autenticado. Partidas de equipes anteriores usam o lado registrado do jogador.
IDs genéricos manuais exigem também equipe e nome para evitar misturar pessoas.
