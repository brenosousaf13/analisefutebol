import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    buildLibraryItems, applyRefinements, countByTab, filterByTab, buildFilterOptions, sortItems, groupItems,
    htmlToText, normalize, formatRelative, formatDay, parsePrefs, DEFAULT_PREFS, readUrlState, writeUrlState, NO_COMPETITION,
} from '../src/utils/libraryModel.ts';
import { parseVideoUrl } from '../src/utils/mediaEmbed.ts';

const analysis = (id, home, away, extra = {}) => ({
    id, titulo: `${home} x ${away}`, tipo: 'partida', status: 'rascunho',
    home_team_name: home, away_team_name: away, home_team_logo: '', away_team_logo: '',
    home_score: 1, away_score: 0, created_at: '2026-11-10T12:00:00Z', updated_at: '2026-11-11T12:00:00Z', ...extra,
});
const A1 = analysis('a1', 'Flamengo', 'Palmeiras', { competition: 'Brasileirão' });
const A2 = analysis('a2', 'Bahia', 'Flamengo', { competition: 'Brasileirão', created_at: '2026-10-03T12:00:00Z', updated_at: '2026-10-04T12:00:00Z' });
const A3 = analysis('a3', 'Racing', 'Boca', { created_at: '2026-10-20T12:00:00Z', updated_at: '2026-10-21T12:00:00Z' });
const notes = [
    { analysis_id: 'a1', player_id: 9, name: 'Caio Nunes', number: 9, team: 'home', note: '<p>Recebe de costas.</p>' },
    // mesma nota repetida em outra cena/variante: deve virar um item so
    { analysis_id: 'a1', player_id: 9, name: 'Caio Nunes', number: 9, team: 'home', note: '<p>Recebe de costas.</p><p>Demora a girar.</p>' },
    { analysis_id: 'a1', player_id: 10, name: 'Iago Prado', number: 10, team: 'away', note: '<p></p>' },
    { analysis_id: 'zzz', player_id: 1, name: 'Fantasma', team: 'home', note: 'texto' },
    { analysis_id: 'a2', player_id: 5, name: 'Vítor Sales', number: 5, team: 'home', note: 'Sai bem na antecipação' },
];
const media = [
    { id: 'm1', kind: 'video', url: 'https://youtu.be/dQw4w9WgXcQ', title: 'Pressão alta', analysis_id: 'a1', created_at: '2026-11-12T12:00:00Z', updated_at: '2026-11-12T12:00:00Z' },
    { id: 'm2', kind: 'image', url: 'https://x/y.png', title: 'Bloco baixo', analysis_id: null, created_at: '2026-09-01T12:00:00Z', updated_at: '2026-09-01T12:00:00Z' },
];
const items = buildLibraryItems({ analyses: [A1, A2, A3], notes, media });

test('monta partidas, midias e anotacoes, juntando as notas repetidas', () => {
    assert.deepEqual(countByTab(items), { tudo: 7, partidas: 3, midias: 2, anotacoes: 2 });
    const caio = items.find(i => i.kind === 'anotacao' && i.playerName === 'Caio Nunes');
    assert.equal(caio.noteText, 'Recebe de costas. Demora a girar.');
    assert.equal(caio.teamName, 'Flamengo');
    assert.equal(caio.competition, 'Brasileirão');
    assert.ok(!items.some(i => i.kind === 'anotacao' && i.playerName === 'Iago Prado'), 'nota vazia nao vira item');
    assert.ok(!items.some(i => i.kind === 'anotacao' && i.playerName === 'Fantasma'), 'nota de analise desconhecida e ignorada');
    assert.deepEqual(items.find(i => i.key === 'partida:a1').players, ['Caio Nunes']);
});

test('midia herda times e competicao da partida ligada', () => {
    const m1 = items.find(i => i.key === 'midia:m1');
    assert.deepEqual(m1.teams, ['Flamengo', 'Palmeiras']);
    assert.equal(m1.competition, 'Brasileirão');
    assert.deepEqual(items.find(i => i.key === 'midia:m2').teams, []);
});

test('busca ignora acento e caixa, exige 2 letras e combina palavras', () => {
    assert.equal(applyRefinements(items, { query: 'vitor', times: [], jogadores: [], competicoes: [] }).length, 2); // anotacao + partida dele
    assert.equal(applyRefinements(items, { query: 'FLAMENGO palmeiras', times: [], jogadores: [], competicoes: [] }).every(i => ['a1'].includes(i.analysisId)), true);
    assert.equal(applyRefinements(items, { query: 'f', times: [], jogadores: [], competicoes: [] }).length, items.length);
    assert.equal(applyRefinements(items, { query: 'nada disso', times: [], jogadores: [], competicoes: [] }).length, 0);
});

test('filtros: dentro de um, soma; entre filtros, cruza', () => {
    const none = { query: '', jogadores: [] };
    const flamengo = applyRefinements(items, { ...none, times: ['flamengo'], competicoes: [] });
    assert.deepEqual(flamengo.map(i => i.key).sort(), ['anotacao:a1:9:home', 'midia:m1', 'partida:a1', 'partida:a2']);
    const bahiaOuRacing = applyRefinements(items, { ...none, times: ['bahia', 'racing'], competicoes: [] });
    assert.deepEqual(bahiaOuRacing.map(i => i.key).sort(), ['anotacao:a2:5:home', 'partida:a2', 'partida:a3']);
    const cruzado = applyRefinements(items, { ...none, times: ['flamengo'], competicoes: ['brasileirao'] });
    assert.equal(cruzado.length, 4);
    // item sem competicao some quando ha filtro de competicao
    assert.equal(applyRefinements(items, { ...none, times: [], competicoes: ['brasileirao'] }).some(i => i.key === 'partida:a3'), false);
    assert.deepEqual(applyRefinements(items, { ...none, times: [], competicoes: [], jogadores: ['caio nunes'] }).map(i => i.key).sort(), ['anotacao:a1:9:home', 'partida:a1']);
});

test('abas filtram por tipo e as contagens seguem os filtros', () => {
    const refined = applyRefinements(items, { query: '', times: ['flamengo'], jogadores: [], competicoes: [] });
    assert.deepEqual(countByTab(refined), { tudo: 4, partidas: 2, midias: 1, anotacoes: 1 });
    assert.equal(filterByTab(refined, 'midias').length, 1);
});

test('opcoes dos filtros trazem so o que existe, com contagem', () => {
    const o = buildFilterOptions(items);
    assert.deepEqual(o.competicoes.map(c => [c.label, c.count]), [['Brasileirão', 5]]);
    assert.equal(o.times.find(t => t.label === 'Flamengo').count, 4);
    assert.deepEqual(o.jogadores.map(j => j.label), ['Caio Nunes', 'Vítor Sales']);
});

test('ordena por recentes, ultima edicao e nome', () => {
    assert.deepEqual(sortItems(items, 'recentes').map(i => i.key).slice(0, 3), ['midia:m1', 'anotacao:a1:9:home', 'partida:a1']);
    assert.equal(sortItems(items, 'nome')[0].title, 'Bahia x Flamengo');
    assert.equal(sortItems(items, 'edicao')[0].key, 'midia:m1');
    assert.equal(sortItems(items.filter(i => i.kind === 'partida'), 'edicao')[0].key, 'partida:a1');
});

test('agrupar: nenhum nao cria grupo; mes, tipo e competicao nunca criam grupo vazio', () => {
    const sorted = sortItems(items, 'recentes');
    assert.equal(groupItems(sorted, 'nenhum').length, 1);
    assert.deepEqual(groupItems([], 'nenhum'), []);
    const meses = groupItems(sorted, 'mes');
    assert.deepEqual(meses.map(g => g.label), ['Novembro de 2026', 'Outubro de 2026', 'Setembro de 2026']);
    assert.equal(meses.reduce((n, g) => n + g.items.length, 0), items.length);
    assert.deepEqual(groupItems(sorted, 'tipo').map(g => g.label), ['Partidas', 'Mídias', 'Jogadores']);
    const comps = groupItems(sorted, 'competicao');
    assert.deepEqual(comps.map(g => g.label), ['Brasileirão', NO_COMPETITION]);
    assert.equal(comps.at(-1).items.length, 2); // a3 e a midia sem partida
    assert.deepEqual(groupItems(sorted.filter(i => i.kind === 'midia'), 'tipo').map(g => g.label), ['Mídias']);
});

test('texto, datas e preferencias', () => {
    assert.equal(htmlToText('<h2>Título</h2><ul><li>um</li><li>dois &amp; três</li></ul>'), 'Título um dois & três');
    assert.equal(normalize('  Atlético  MINEIRO '), 'atletico mineiro');
    const now = new Date('2026-11-16T12:00:00Z');
    assert.equal(formatRelative('2026-11-16T11:59:30Z', now), 'agora');
    assert.equal(formatRelative('2026-11-16T10:00:00Z', now), 'há 2 h');
    assert.equal(formatRelative('2026-11-13T12:00:00Z', now), 'há 3 d');
    assert.equal(formatRelative('2026-11-02T15:00:00Z', now), '2 nov');
    assert.equal(formatDay('2025-12-25T15:00:00Z', now), '25 dez 2025');
    assert.deepEqual(parsePrefs(null), DEFAULT_PREFS);
    assert.deepEqual(parsePrefs('lixo{'), DEFAULT_PREFS);
    assert.deepEqual(parsePrefs('{"sort":"nome","group":"mes","view":"lista"}'), { sort: 'nome', group: 'mes', view: 'lista' });
    assert.deepEqual(parsePrefs('{"sort":"x","group":1,"view":"y"}'), DEFAULT_PREFS);
});

test('endereco: so grava o que difere do padrao e le de volta', () => {
    const base = { tab: 'tudo', query: '', times: [], jogadores: [], competicoes: [], item: null };
    assert.equal(writeUrlState(base).toString(), '');
    const state = { tab: 'midias', query: 'gol', times: ['flamengo', 'sao paulo'], jogadores: [], competicoes: ['copa, do brasil'], item: 'partida:a1' };
    const params = writeUrlState(state);
    assert.deepEqual(readUrlState(new URLSearchParams(params.toString())), state);
    assert.equal(readUrlState(new URLSearchParams('tipo=banana')).tab, 'tudo');
});

test('video: reconhece YouTube e Vimeo e recusa o resto', () => {
    const yt = parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s');
    assert.equal(yt.provider, 'youtube');
    assert.equal(yt.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&start=90');
    assert.equal(yt.thumbnailUrl, 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    for (const url of ['https://youtu.be/dQw4w9WgXcQ', 'youtube.com/shorts/dQw4w9WgXcQ', 'https://m.youtube.com/embed/dQw4w9WgXcQ', 'https://www.youtube.com/live/dQw4w9WgXcQ']) {
        assert.equal(parseVideoUrl(url)?.id, 'dQw4w9WgXcQ', url);
    }
    assert.equal(parseVideoUrl('https://vimeo.com/123456789').embedUrl, 'https://player.vimeo.com/video/123456789');
    assert.equal(parseVideoUrl('https://vimeo.com/123456789/abcdef012').embedUrl, 'https://player.vimeo.com/video/123456789?h=abcdef012');
    for (const bad of ['', 'banana', 'https://example.com/video.mp4', 'https://youtube.com/watch?v=curto', 'javascript:alert(1)', 'https://evil.com/?u=youtube.com/watch?v=dQw4w9WgXcQ', 'https://notyoutube.com/watch?v=dQw4w9WgXcQ']) {
        assert.equal(parseVideoUrl(bad), null, bad);
    }
});
/* ───── índice da busca de perfis (header único) ───── */
import { buildProfileIndex, searchProfiles } from '../src/components/library/profileIndex.ts';

test('busca de perfis: conta análises (não anotações) e guarda o time mais recente do jogador', () => {
    const logo = id => `https://media.api-sports.io/football/teams/${id}.png`;
    const B1 = analysis('b1', 'Flamengo', 'Palmeiras', { home_team_logo: logo(127), away_team_logo: logo(121), created_at: '2026-11-10T12:00:00Z' });
    const B2 = analysis('b2', 'Brasil', 'Argentina', { created_at: '2026-10-01T12:00:00Z' });
    const B3 = analysis('b3', 'Flamengo', 'Bahia', { home_team_logo: logo(127), created_at: '2026-09-01T12:00:00Z' });
    const rows = [
        { analysis_id: 'b1', player_id: 9, name: 'Caio Nunes', number: 9, team: 'home', note: 'nota 1' },
        { analysis_id: 'b2', player_id: 9, name: 'Caio Nunes', number: 9, team: 'home', note: 'nota 2' },
        { analysis_id: 'b2', player_id: 9, name: 'Caio Nunes', number: 9, team: 'home', note: 'nota 2 de novo, outra cena' },
    ];
    const list = [B1, B2, B3];
    const built = buildLibraryItems({ analyses: list, notes: rows, media: [] });
    const index = buildProfileIndex(built, new Map(list.map(a => [a.id, a])));

    const flamengo = index.find(h => h.kind === 'time' && h.name === 'Flamengo');
    assert.equal(flamengo.count, 2);          // b1 e b3
    assert.equal(flamengo.teamId, 127);       // id para descobrir o país
    assert.equal(index.find(h => h.name === 'Brasil').teamId, undefined);

    const caio = index.find(h => h.kind === 'jogador');
    assert.equal(caio.count, 2);              // duas análises, mesmo com notas repetidas
    assert.equal(caio.team, 'Flamengo');      // a análise mais recente
    assert.deepEqual(caio.teams.map(t => t.name), ['Flamengo', 'Brasil']);

    assert.deepEqual(searchProfiles(index, 'flam', 5).map(h => h.name), ['Flamengo']);
});
