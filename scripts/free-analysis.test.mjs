import assert from 'node:assert/strict';
import { test, beforeEach, afterEach, mock } from 'node:test';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

const serviceUrl = new URL('../src/services/apiFootballService.ts', import.meta.url).href;
registerHooks({
    resolve(specifier, context, nextResolve) {
        if (context.parentURL?.endsWith('/customMatchService.ts') && specifier === './analysisService') return { url: 'test:analysis-service', shortCircuit: true };
        if (context.parentURL?.includes('/src/') && specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
            return nextResolve(`${specifier}.ts`, context);
        }
        if (context.parentURL === serviceUrl && specifier === 'axios') return { url: 'test:agenda-api', shortCircuit: true };
        return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
        if (url === 'test:agenda-api') {
            return { format: 'module', source: 'export default { create: () => ({ get: (...args) => globalThis.agendaApi(...args) }) };', shortCircuit: true };
        }
        if (url === 'test:analysis-service') {
            return { format: 'module', source: 'export const analysisService = { createBlankAnalysis: async (type, data) => { globalThis.created = data; return "new-id"; }, setSeason: async (id, season) => { globalThis.createdSeason = season; } };', shortCircuit: true };
        }
        if (url === serviceUrl) {
            return { format: 'module-typescript', source: readFileSync(new URL(url), 'utf8').replace('import.meta.env.VITE_API_FOOTBALL_KEY', '"test-key"'), shortCircuit: true };
        }
        return nextLoad(url, context);
    },
});
const { apiFootballService } = await import(serviceUrl);

const { apiSeasonLabel, formatSeason, seasonForDate, seasonFormatForLeague, seasonOptions, suggestedSeason } = await import('../src/utils/seasons.ts');
const { formatDayHeading, formatDayTitle, lastDays, TEAM_GAMES_SEARCH_ENABLED, AGENDA_DATE_NAVIGATION_ENABLED } = await import('../src/utils/agendaDates.ts');
const { groupGamesByDay, mergeTeamGames } = await import('../src/utils/teamGames.ts');
const { buildLibraryItems, competitionLabel } = await import('../src/utils/libraryModel.ts');
const { TRACKED_LEAGUES } = await import('../src/data/trackedLeagues.ts');
const { FootballPlanError } = await import('../src/services/footballRequestQueue.ts');

const storage = new Map();
globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
};
const reply = (response, errors = []) => ({ data: { response, errors }, headers: { 'x-ratelimit-limit': '10000', 'x-ratelimit-remaining': '10000' } });

beforeEach(() => {
    storage.clear();
    mock.timers.enable({ apis: ['Date'], now: new Date('2026-11-18T15:00:00Z') });
});
afterEach(() => mock.timers.reset());

test('the paid-plan features stay hidden until launch', () => {
    assert.equal(AGENDA_DATE_NAVIGATION_ENABLED, false);
    assert.equal(TEAM_GAMES_SEARCH_ENABLED, false);
});

test('each competition uses the season format of its calendar', () => {
    for (const id of [71, 72, 73, 13, 11, 541, 15, 128, 130, 1, 10, 531]) assert.equal(seasonFormatForLeague(id), 'year', String(id));
    for (const id of [2, 3, 848, 39, 45, 48, 140, 143, 135, 137, 78, 81, 61, 66, 5]) assert.equal(seasonFormatForLeague(id), 'split', String(id));
    assert.equal(seasonFormatForLeague(undefined), 'year');
});

test('season labels and the season that contains a date', () => {
    assert.equal(formatSeason('year', 2026), '2026');
    assert.equal(formatSeason('split', 2025), '2025/26');
    assert.equal(formatSeason('split', 2099), '2099/00');
    assert.equal(seasonForDate('year', '2026-11-18'), '2026');
    assert.equal(seasonForDate('split', '2026-11-18'), '2026/27');
    assert.equal(seasonForDate('split', '2027-03-10'), '2026/27');
    assert.equal(seasonForDate('split', '2026-06-30'), '2025/26');
    assert.equal(seasonForDate('split', '2026-07-01'), '2026/27');
    assert.equal(suggestedSeason('both', '2026-11-18'), '2026');
    assert.equal(suggestedSeason('split', '2026-03-10'), '2025/26');
});

test('season options go from the newest to the oldest and always include the match date season', () => {
    const year = seasonOptions('year', '2026-11-18');
    assert.deepEqual(year.slice(0, 3), ['2026', '2025', '2024']);
    assert.equal(year.length, 8);
    const split = seasonOptions('split', '2026-11-18');
    assert.deepEqual(split.slice(0, 3), ['2026/27', '2025/26', '2024/25']);
    const both = seasonOptions('both', '2026-11-18');
    assert.deepEqual(both.slice(0, 4), ['2026', '2026/27', '2025', '2025/26']);
    assert.equal(new Set(both).size, both.length);
    // data bem antiga: a temporada dela continua oferecida
    assert.ok(seasonOptions('year', '2026-11-18', '2015-05-01').includes('2015'));
    assert.ok(seasonOptions('split', '2026-11-18', '2015-05-01').includes('2014/15'));
    // data da partida mais nova que hoje: a lista parte dela
    assert.equal(seasonOptions('year', '2026-11-18', '2027-02-01')[0], '2027');
});

test('an API season becomes the label of the competition format', () => {
    assert.equal(apiSeasonLabel(39, 2025), '2025/26');
    assert.equal(apiSeasonLabel(71, 2026), '2026');
    assert.equal(apiSeasonLabel(71, undefined), undefined);
});

test('day titles and headings', () => {
    const today = '2026-11-18';
    assert.equal(formatDayTitle('2026-11-18', today), 'Jogos de hoje');
    assert.equal(formatDayTitle('2026-11-17', today), 'Jogos de ontem');
    assert.equal(formatDayTitle('2026-11-14', today), 'Jogos de sáb, 14/11');
    assert.equal(formatDayHeading('2026-11-18', today), 'Hoje');
    assert.equal(formatDayHeading('2026-11-17', today), 'Ontem');
    assert.equal(formatDayHeading('2026-11-15', today), 'domingo, 15/11');
    assert.deepEqual(lastDays(today, 3), ['2026-11-16', '2026-11-17', '2026-11-18']);
});

const game = (id, home, away, iso, status = 'FT', league = 71) => ({
    fixture: { id, timestamp: Date.parse(iso) / 1000, date: iso, status: { short: status } },
    league: { id: league, name: 'x', round: 'Regular Season - 1' },
    teams: { home: { id: home, name: 'H' + home }, away: { id: away, name: 'A' + away } },
    goals: { home: 1, away: 0 },
});

test('team games merge today with the history, without repeats, newest first, grouped by Brasília day', () => {
    const history = [
        game(1, 10, 20, '2026-11-08T19:00:00-03:00'),
        game(2, 30, 10, '2026-11-15T16:00:00-03:00', 'FT'),
        game(5, 10, 40, '2026-11-15T21:00:00-03:00'),
    ];
    const todayGames = [
        game(2, 30, 10, '2026-11-15T16:00:00-03:00', '2H'), // mais atual que o histórico
        game(3, 10, 50, '2026-11-18T21:30:00-03:00', 'NS'),
        game(4, 60, 70, '2026-11-18T20:00:00-03:00', 'NS'), // outro time: fora
    ];
    const merged = mergeTeamGames(10, todayGames, history);
    assert.deepEqual(merged.map(g => g.fixture.id), [3, 5, 2, 1]);
    assert.equal(merged.find(g => g.fixture.id === 2).fixture.status.short, '2H');
    assert.deepEqual(groupGamesByDay(merged).map(g => [g.day, g.games.length]), [['2026-11-18', 1], ['2026-11-15', 2], ['2026-11-08', 1]]);
    // jogo da noite que já é "amanhã" em UTC continua no dia de Brasília
    assert.equal(groupGamesByDay([game(9, 10, 11, '2026-11-15T22:30:00-03:00')])[0].day, '2026-11-15');
});

test('last games of a team: one request, tracked competitions only, cached for 30 minutes', async () => {
    const calls = [];
    globalThis.agendaApi = async (path, { params }) => {
        calls.push({ path, params });
        return reply([
            game(1, 77, 2, '2026-11-08T19:00:00-03:00'),
            game(2, 3, 77, '2026-11-15T16:00:00-03:00'),
            game(3, 77, 9, '2026-11-11T21:30:00-03:00', 'FT', 999), // competição fora da lista acompanhada
        ]);
    };
    const first = await apiFootballService.getTeamFixtures(77);
    assert.deepEqual(first.map(g => g.fixture.id), [2, 1]);
    assert.deepEqual(calls, [{ path: '/fixtures', params: { team: 77, last: 15, timezone: 'America/Sao_Paulo' } }]);
    assert.equal((await apiFootballService.getTeamFixtures(77)).length, 2);
    assert.equal(calls.length, 1);
    mock.timers.tick(31 * 60 * 1000);
    await apiFootballService.getTeamFixtures(77);
    assert.equal(calls.length, 2);
});

test('the free plan error reaches the screen and is not cached', async () => {
    let calls = 0;
    globalThis.agendaApi = async () => {
        calls++;
        if (calls === 1) return reply([], { plan: 'Free plans do not have access to the Last parameter.' });
        return reply([game(1, 88, 2, '2026-11-08T19:00:00-03:00')]);
    };
    await assert.rejects(apiFootballService.getTeamFixtures(88), error => error instanceof FootballPlanError);
    assert.equal((await apiFootballService.getTeamFixtures(88)).length, 1);
    assert.equal(calls, 2);
});

test('the library shows the season and ignores the empty away side of a one-team analysis', () => {
    assert.equal(competitionLabel({ competition: 'Brasileirão Série A', season: '2026' }), 'Brasileirão Série A · 2026');
    assert.equal(competitionLabel({ competition: 'Brasileirão Série A', season: '' }), 'Brasileirão Série A');
    assert.equal(competitionLabel({ competition: '', season: '2026' }), '2026');
    const analysis = (id, away, season) => ({
        id, titulo: 'T' + id, tipo: 'analise_completa', status: 'rascunho', home_team_name: 'Flamengo', away_team_name: away,
        home_team_logo: '', away_team_logo: '', home_score: 0, away_score: 0, created_at: '2026-11-18T10:00:00Z', updated_at: '2026-11-18T10:00:00Z',
        competition: 'Brasileirão Série A', season,
    });
    const items = buildLibraryItems({ analyses: [analysis('a', '', '2026'), analysis('b', 'Palmeiras', undefined)], notes: [], media: [] });
    const one = items.find(item => item.key === 'partida:a');
    assert.deepEqual(one.teams, ['Flamengo']);
    assert.equal(one.season, '2026');
    assert.ok(one.searchText.includes('2026'));
    assert.equal(items.find(item => item.key === 'partida:b').season, '');
});

const { mainCompetition } = await import('../src/utils/teamCompetition.ts');
const { createAnalysisFromTeam } = await import('../src/services/customMatchService.ts');
const comp = (id, name, type, country, year, start, end) => ({
    league: { id, name, type, logo: '' }, country: { name: country, code: null, flag: null }, seasons: [{ year, start, end, current: true }],
});
const FLAMENGO = [
    comp(624, 'Carioca - 1', 'League', 'Brazil', 2026, '2026-01-10', '2026-03-28'),
    comp(667, 'Friendlies Clubs', 'Cup', 'World', 2026, '2026-01-01', '2026-12-31'),
    comp(13, 'CONMEBOL Libertadores', 'Cup', 'World', 2026, '2026-02-03', '2026-11-28'),
    comp(71, 'Serie A', 'League', 'Brazil', 2026, '2026-01-28', '2026-12-02'),
];

test('the main competition of a team is its national league, never the state one or a friendly', () => {
    assert.deepEqual(mainCompetition(FLAMENGO), { name: 'Brasileirão Série A', season: '2026' });
    assert.equal(mainCompetition([
        comp(2, 'UEFA Champions League', 'Cup', 'World', 2026, '2026-07-07', '2027-05-29'),
        comp(39, 'Premier League', 'League', 'England', 2026, '2026-08-21', '2027-05-23'),
    ]).season, '2026/27');
    // fora da lista acompanhada: vale a liga de calendário mais longo, com o nome da API
    assert.deepEqual(mainCompetition([
        comp(900, 'Regional', 'League', 'Brazil', 2026, '2026-01-10', '2026-03-28'),
        comp(901, 'Primeira Liga', 'League', 'Portugal', 2026, '2026-08-07', '2027-05-16'),
    ]), { name: 'Primeira Liga', season: '2026/27' });
});

test('a national team uses its latest tracked cup, and friendlies only as a last resort', () => {
    const friendly = comp(10, 'Friendlies', 'Cup', 'World', 2026, '2026-01-01', '2026-12-31');
    const best = mainCompetition([friendly,
        comp(9, 'Copa America', 'Cup', 'World', 2024, '2024-06-20', '2024-07-14'),
        comp(1, 'World Cup', 'Cup', 'World', 2026, '2026-06-11', '2026-07-19')]);
    assert.deepEqual(best, { name: leagueNames(1), season: '2026' });
    assert.equal(mainCompetition([friendly]).name, leagueNames(10));
    assert.equal(mainCompetition([]), null);
    assert.equal(mainCompetition([{ league: { id: 1, name: 'x', type: 'Cup' }, country: { name: 'World' }, seasons: [] }]), null);
});
function leagueNames(id) { return TRACKED_LEAGUES.find(league => league.id === id).name; }

const TEAM = { id: 127, name: 'Flamengo', logo: 'logo/127.png', country: 'Brazil' };

test('a one-team analysis takes the competition from the API, with a single cached request', async () => {
    const calls = [];
    globalThis.agendaApi = async (path, { params }) => {
        calls.push([path, params]);
        return path === '/leagues' ? reply(FLAMENGO) : reply([{ team: TEAM, players: [{ id: 1, name: 'Rossi', age: 30, number: 1, position: 'Goalkeeper', photo: '' }] }]);
    };
    assert.equal((await apiFootballService.getTeamCompetition(127)).name, 'Brasileirão Série A'); // a janela mostra antes de criar
    const result = await createAnalysisFromTeam({ team: TEAM, date: '2026-11-18' });
    assert.deepEqual(result, { analysisId: 'new-id', missingSquads: [] });
    assert.equal(globalThis.created.competition, 'Brasileirão Série A');
    assert.equal(globalThis.createdSeason, '2026');
    assert.equal(globalThis.created.awayTeam, '');
    assert.equal(globalThis.created.homeSubstitutes.length, 1);
    assert.deepEqual(calls.filter(([path]) => path === '/leagues'), [['/leagues', { team: 127, current: 'true' }]]);
});

test('without an answer from the API the one-team analysis is still created, just without the competition', async () => {
    globalThis.agendaApi = async () => reply([], { plan: 'blocked' });
    const result = await createAnalysisFromTeam({ team: { ...TEAM, id: 9127 }, date: '2026-11-18' });
    assert.equal(result.analysisId, 'new-id');
    assert.equal(globalThis.created.competition, undefined);
    assert.equal(globalThis.createdSeason, undefined);
});
