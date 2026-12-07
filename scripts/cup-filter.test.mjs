import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({
    resolve(specifier, context, nextResolve) {
        if (context.parentURL?.includes('/src/') && specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return nextResolve(`${specifier}.ts`, context);
        return nextResolve(specifier, context);
    },
});
const { isTrackedFixture, isRelevantCupFixture } = await import('../src/utils/trackedFixtures.ts');
const { NATIONAL_CUPS } = await import('../src/data/nationalCups.ts');
const { TRACKED_LEAGUE_IDS } = await import('../src/data/trackedLeagues.ts');
const { TOP_DIVISION_CLUBS } = await import('../src/data/topDivisionClubs.ts');

const clubId = (leagueId, name) => {
    const club = TOP_DIVISION_CLUBS[leagueId].find(([, n]) => n === name);
    assert.ok(club, `${name} não está na lista da liga ${leagueId}`);
    return club[0];
};
const SMALL_A = 9_000_001; // fora de qualquer 1ª divisão
const SMALL_B = 9_000_002;
const game = (league, home, away) => ({ league: { id: league }, teams: { home: { id: home }, away: { id: away } } });

test('every national cup points to a tracked cup and a top league with a club list', () => {
    assert.equal(NATIONAL_CUPS.length, 8);
    for (const cup of NATIONAL_CUPS) {
        assert.ok(TRACKED_LEAGUE_IDS.has(cup.cupId), `copa ${cup.cupId} fora das acompanhadas`);
        assert.ok(TOP_DIVISION_CLUBS[cup.topLeagueId]?.length >= 18, `liga ${cup.topLeagueId} sem clubes`);
    }
});

test('club lists have no repeated team ids', () => {
    for (const [leagueId, list] of Object.entries(TOP_DIVISION_CLUBS)) {
        assert.equal(new Set(list.map(([id]) => id)).size, list.length, `liga ${leagueId}`);
    }
});

test('cups keep a match when at least one team is from the top division', () => {
    const flamengo = clubId(71, 'Flamengo');
    const palmeiras = clubId(71, 'Palmeiras');
    assert.equal(isTrackedFixture(game(73, flamengo, SMALL_A)), true);   // grande x pequeno
    assert.equal(isTrackedFixture(game(73, SMALL_A, palmeiras)), true);  // vale nos dois lados
    assert.equal(isTrackedFixture(game(73, flamengo, palmeiras)), true);
});

test('cups drop matches where neither team is from the top division', () => {
    assert.equal(isTrackedFixture(game(73, SMALL_A, SMALL_B)), false);
    assert.equal(isTrackedFixture(game(45, SMALL_A, SMALL_B)), false);   // FA Cup
    assert.equal(isTrackedFixture(game(48, SMALL_A, SMALL_B)), false);   // EFL Cup
    assert.equal(isTrackedFixture(game(81, SMALL_A, SMALL_B)), false);   // DFB-Pokal
});

test('each cup uses the top division of its own country', () => {
    const mancity = clubId(39, 'Manchester City');
    assert.equal(isTrackedFixture(game(45, mancity, SMALL_A)), true);    // FA Cup + clube inglês
    assert.equal(isTrackedFixture(game(48, SMALL_A, mancity)), true);    // EFL Cup + clube inglês
    assert.equal(isTrackedFixture(game(73, mancity, SMALL_A)), false);   // Copa do Brasil + clube inglês: não é do país
    assert.equal(isTrackedFixture(game(143, clubId(140, 'Real Madrid'), SMALL_A)), true);
    assert.equal(isTrackedFixture(game(137, clubId(135, 'Juventus'), SMALL_A)), true);
    assert.equal(isTrackedFixture(game(81, clubId(78, 'Bayern München'), SMALL_A)), true);
    assert.equal(isTrackedFixture(game(66, clubId(61, 'Paris Saint Germain'), SMALL_A)), true);
    assert.equal(isTrackedFixture(game(130, clubId(128, 'Boca Juniors'), SMALL_A)), true);
});

test('a team without id in the response is shown rather than hidden', () => {
    assert.equal(isRelevantCupFixture({ league: { id: 73 }, teams: { home: { name: 'X' }, away: { name: 'Y' } } }), true);
});

test('leagues and continental cups are not filtered by division', () => {
    assert.equal(isTrackedFixture(game(71, SMALL_A, SMALL_B)), true);    // Brasileirão
    assert.equal(isTrackedFixture(game(2, SMALL_A, SMALL_B)), true);     // Champions
    assert.equal(isTrackedFixture(game(13, SMALL_A, SMALL_B)), true);    // Libertadores
    assert.equal(isTrackedFixture(game(999, SMALL_A, SMALL_B)), false);  // fora da lista continua fora
});
