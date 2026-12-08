import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (context.parentURL?.includes('/src/') && specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
            return nextResolve(`${specifier}.ts`, context);
        }
        return nextResolve(specifier, context);
    },
});

const {
    filterHiddenLeagues, leagueChoiceGroups, parseHiddenLeagues, serializeHiddenLeagues, setLeaguesHidden,
} = await import('../src/utils/leaguePrefs.ts');
const { validateNewPassword, MIN_PASSWORD_LENGTH } = await import('../src/utils/passwordRules.ts');
const { TRACKED_LEAGUES } = await import('../src/data/trackedLeagues.ts');

test('parseHiddenLeagues aceita só lista de números e ignora lixo', () => {
    assert.deepEqual([...parseHiddenLeagues('[71, 39]')], [71, 39]);
    assert.equal(parseHiddenLeagues(null).size, 0);
    assert.equal(parseHiddenLeagues('').size, 0);
    assert.equal(parseHiddenLeagues('{"a":1}').size, 0);
    assert.equal(parseHiddenLeagues('não é json').size, 0);
    assert.deepEqual([...parseHiddenLeagues('[71, "39", null, 2]')], [71, 2]);
});

test('serializeHiddenLeagues ordena e volta pelo parse', () => {
    const text = serializeHiddenLeagues(new Set([39, 2, 71]));
    assert.equal(text, '[2,39,71]');
    assert.deepEqual([...parseHiddenLeagues(text)], [2, 39, 71]);
});

test('filterHiddenLeagues tira só as ligas ocultas', () => {
    const fixtures = [{ league: { id: 71 } }, { league: { id: 39 } }, { league: {} }, {}];
    assert.equal(filterHiddenLeagues(fixtures, new Set()), fixtures, 'sem ocultas devolve a mesma lista');
    const result = filterHiddenLeagues(fixtures, new Set([71]));
    assert.deepEqual(result, [{ league: { id: 39 } }, { league: {} }, {}]);
});

test('setLeaguesHidden não altera o conjunto original', () => {
    const original = new Set([1]);
    const hidden = setLeaguesHidden(original, [2, 3], true);
    assert.deepEqual([...hidden].sort(), [1, 2, 3]);
    assert.deepEqual([...original], [1]);
    assert.deepEqual([...setLeaguesHidden(hidden, [1, 2], false)], [3]);
});

test('leagueChoiceGroups cobre todas as ligas, na ordem do arquivo', () => {
    const groups = leagueChoiceGroups();
    const ids = groups.flatMap(group => group.leagues.map(league => league.id));
    assert.deepEqual(ids, TRACKED_LEAGUES.map(league => league.id));
    assert.equal(groups[0].group, 'Brasil');
    assert.equal(new Set(groups.map(group => group.group)).size, groups.length, 'um bloco por grupo');
});

test('validateNewPassword', () => {
    assert.match(validateNewPassword('curta', 'curta'), new RegExp(String(MIN_PASSWORD_LENGTH)));
    assert.equal(validateNewPassword('senha-longa-1', 'senha-longa-2'), 'As senhas não coincidem.');
    assert.equal(validateNewPassword('senha-longa-1', 'senha-longa-1'), null);
});
