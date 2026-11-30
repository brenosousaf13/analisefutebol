import assert from 'node:assert/strict';
import { test, beforeEach } from 'node:test';
import { registerHooks } from 'node:module';
import { playerLibraryEntries } from '../src/utils/playerLibrary.ts';
import { noteImageWidth } from '../src/utils/noteImages.ts';
import { buildAnalysisSavePayload } from '../src/services/analysisSavePayload.ts';
import { sharedAnalysisFromPayload } from '../src/services/sharedAnalysisData.ts';

const serviceUrl = new URL('../src/services/playerLibraryService.ts', import.meta.url).href;
registerHooks({
    resolve(specifier, context, next) {
        if (context.parentURL === serviceUrl && specifier === '../lib/supabase') return { url: 'test:player-modal-db', shortCircuit: true };
        if (context.parentURL?.includes('/src/') && specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return next(`${specifier}.ts`, context);
        return next(specifier, context);
    },
    load(url, context, next) {
        if (url === 'test:player-modal-db') return { format: 'module', source: 'export const supabase={auth:{getUser:()=>globalThis.playerModalAuth()},from:table=>globalThis.playerModalQuery(table)};', shortCircuit: true };
        return next(url, context);
    },
});
const { updatePlayerGroupDetails } = await import('../src/utils/playerNotes.ts');
const { getPlayerMatchLibrary } = await import(serviceUrl);
const player = { id: 21, name: 'Jogador', number: 14, position: { x: 20, y: 35 }, note: 'Nota antiga' };
const row = (analysis_id, props = {}) => ({ analysis_id, player_id: 21, name: 'Nome anterior', number: 10, note: 'Nota', team: 'home', ...props });
const match = (id, props = {}) => ({ id, home_team_name: 'Casa', away_team_name: 'Fora', created_at: '2026-11-01', ...props });
const groups = { homePlayersDef: [player], homePlayersOff: [{ ...player, position: { x: 48, y: 70 } }], awayPlayersDef: [], awayPlayersOff: [], homeSubstitutes: [], awaySubstitutes: [] };
let calls, replies;
beforeEach(() => {
    calls = []; replies = [];
    globalThis.playerModalAuth = async () => ({ data: { user: { id: 'owner' } }, error: null });
    globalThis.playerModalQuery = table => {
        const call = { table, filters: [] }; calls.push(call);
        return {
            select(fields) { call.fields = fields; return this; },
            eq(field, value) { call.filters.push([field, value]); return this; },
            order() { return this; },
            range(start, end) { call.range = [start, end]; return Promise.resolve(replies.shift()); },
            in(field, values) { call.ids = [field, values]; return Promise.resolve(replies.shift()); },
        };
    };
});

test('player identity edits preserve each scene position, phases, IDs and source data', () => {
    const source = { ...groups, id: 'scene', fieldDrawings: [{ id: 'line', type: 'line' }] };
    const copy = structuredClone(source);
    const updated = updatePlayerGroupDetails(source, { ...player, name: 'Novo nome', number: 20, note: '<h1>Notas</h1>', position: { x: 99, y: 99 } });
    assert.equal(updated.homePlayersDef[0].name, 'Novo nome');
    assert.equal(updated.homePlayersOff[0].number, 20);
    assert.deepEqual(updated.homePlayersDef[0].position, { x: 20, y: 35 });
    assert.deepEqual(updated.homePlayersOff[0].position, { x: 48, y: 70 });
    assert.equal(updated.homePlayersDef[0].id, 21);
    assert.deepEqual(source, copy);
    assert.deepEqual(updated.fieldDrawings, source.fieldDrawings);
});

test('image widths accept only responsive numeric percentages in the supported range', () => {
    assert.equal(noteImageWidth('55.678'), 55.68);
    for (const value of ['', null, undefined, 'width:50%', '50;position:fixed', -10, 0, 101, Infinity, NaN]) assert.equal(noteImageWidth(value), null);
});

test('player rich notes with resized images retain caption and width through atomic save/read', () => {
    const note = '<h2>Construção</h2><figure data-note-width="55.5" style="width:55.5%"><img src="https://example.com/image.png" alt="Plano"><figcaption>Plano</figcaption></figure>';
    const payload = buildAnalysisSavePayload({ ...groups, homePlayersDef: [{ ...player, note }], homeTeam: 'Casa', awayTeam: 'Fora', boards: [], tags: [] });
    const loaded = sharedAnalysisFromPayload({ ...payload, analysis: { ...payload.analysis, id: payload.id } });
    assert.equal(loaded.homePlayersDef[0].note, note);
    assert.deepEqual(loaded.homePlayersDef[0].position, player.position);
});

test('player library deduplicates phase/scene notes and follows stable IDs after renaming', () => {
    const entries = playerLibraryEntries({ ...player, name: 'Nome novo' }, [row('one'), row('one', { variant: 'offensive' }), row('one', { board_id: 'scene', note: 'Nota na cena' }), row('two', { team: 'away', note: 'Outra partida' }), row('unrelated', { player_id: 99 })], [match('one'), match('two', { match_date: '2026-11-11' }), match('unrelated')]);
    assert.deepEqual(entries.map(entry => entry.id), ['two', 'one']);
    assert.equal(entries[0].opponent, 'Casa');
    assert.equal(entries[1].notes.length, 2);
    assert.equal(entries[1].opponent, 'Fora');
});

test('a previous team is selected from player records, even against the current team', () => {
    const entries = playerLibraryEntries(player, [row('past', { team: 'away' })], [match('past', { home_team_name: 'Time atual', away_team_name: 'Time anterior' })], { name: 'Time atual' });
    assert.equal(entries[0].opponent, 'Time atual');
});

test('manual placeholder IDs never mix with another team or another manual player', () => {
    const entries = playerLibraryEntries({ ...player, isManual: true }, [row('correct', { is_manual: true, name: player.name }), row('wrong-player', { is_manual: true, name: 'Outro jogador' }), row('wrong-team', { is_manual: true, name: player.name })], [match('correct'), match('wrong-player'), match('wrong-team', { home_team_name: 'Outro time' })], { name: 'Casa' });
    assert.deepEqual(entries.map(entry => entry.id), ['correct']);
});

test('authenticated library always restricts player and match queries to the owner', async () => {
    replies.push({ data: [row('one')], error: null }, { data: [match('one')], error: null });
    assert.equal((await getPlayerMatchLibrary(player)).length, 1);
    assert.deepEqual(calls[0].filters, [['player_id', 21], ['analyses.user_id', 'owner']]);
    assert.deepEqual(calls[1].filters, [['user_id', 'owner']]);
    assert.deepEqual(calls[1].ids, ['id', ['one']]);
});

test('library paginates player records and tolerates missing legacy competition column', async () => {
    replies.push({ data: Array.from({ length: 500 }, () => row('one')), error: null }, { data: [row('two')], error: null }, { data: null, error: { message: 'column competition does not exist' } }, { data: [match('one'), match('two')], error: null });
    assert.equal((await getPlayerMatchLibrary(player)).length, 2);
    assert.deepEqual(calls.slice(0, 2).map(call => call.range), [[0, 499], [500, 999]]);
    assert.ok(calls[2].fields.includes('competition'));
    assert.ok(!calls[3].fields.includes('competition'));
});

test('empty libraries avoid extra queries and unauthenticated sessions cannot load notes', async () => {
    replies.push({ data: [], error: null });
    assert.deepEqual(await getPlayerMatchLibrary(player), []);
    assert.equal(calls.length, 1);
    globalThis.playerModalAuth = async () => ({ data: { user: null }, error: null });
    await assert.rejects(getPlayerMatchLibrary(player), /Entre na sua conta/);
    assert.equal(calls.length, 1);
});
