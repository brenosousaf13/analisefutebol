import assert from 'node:assert/strict';
import { test, beforeEach } from 'node:test';
import { registerHooks } from 'node:module';
import { markdownToNoteHtml, noteSearchKey } from '../src/utils/noteMarkup.ts';
import { teamMatchSide, teamMatchEntries, teamPlayers } from '../src/utils/teamLibrary.ts';

const service = new URL('../src/services/teamLibraryService.ts', import.meta.url).href;
registerHooks({
    resolve(specifier, context, next) {
        if (context.parentURL === service && specifier === '../lib/supabase') return { url: 'test:team-library-db', shortCircuit: true };
        return next(specifier, context);
    },
    load(url, context, next) {
        if (url === 'test:team-library-db') return { format: 'module', source: 'export const supabase = { auth: { getUser: () => globalThis.teamLibraryAuth() }, from: table => globalThis.teamLibraryQuery(table) };', shortCircuit: true };
        return next(url, context);
    },
});
const { getTeamMatchLibrary } = await import(service);
let calls, responses;
beforeEach(() => {
    calls = []; responses = [];
    globalThis.teamLibraryAuth = async () => ({ data: { user: { id: 'owner' } }, error: null });
    globalThis.teamLibraryQuery = table => {
        const call = { table }; calls.push(call);
        return {
            select(fields) { call.fields = fields; return this; },
            eq(field, value) { call.owner = [field, value]; return this; },
            order() { return this; },
            range(start, end) { call.range = [start, end]; return Promise.resolve(responses.shift()); },
        };
    };
});
const logo = id => `https://media.api-sports.io/football/teams/${id}.png`;
const match = (id, props = {}) => ({ id, home_team_name: 'Atlético-MG', away_team_name: 'Vasco', home_team_logo: logo(1), away_team_logo: logo(2), created_at: '2026-11-01', ...props });

test('Markdown accepts H1–H3, bold and lists while escaping pasted HTML', () => {
    const html = markdownToNoteHtml('# Título\n## Plano\n### Detalhes\n- **Pressão** alta\n- Cobertura\n1. Primeiro\n2. Segundo\n<script>alert(1)</script>');
    assert.ok(html.includes('<h1>Título</h1><h2>Plano</h2><h3>Detalhes</h3>'));
    assert.ok(html.includes('<ul><li><strong>Pressão</strong> alta</li><li>Cobertura</li></ul>'));
    assert.ok(html.includes('<ol><li>Primeiro</li><li>Segundo</li></ol>'));
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!html.includes('<script>'));
    assert.equal(noteSearchKey(' /Gustavo-Scárpa '), 'gustavo scarpa');
});

test('team identity uses API IDs, supports away matches and normalized names, and avoids partial matches', () => {
    assert.equal(teamMatchSide({ name: 'Nome novo', logo: logo(1) }, match('1')), 'home');
    assert.equal(teamMatchSide({ name: 'Vasco', logo: logo(2) }, match('1')), 'away');
    assert.equal(teamMatchSide({ name: 'Atletico MG' }, match('1')), 'home');
    assert.equal(teamMatchSide({ name: 'Atlético-MG', logo: logo(99) }, match('1')), null);
    assert.equal(teamMatchSide({ name: 'Atlético' }, match('1')), null);
    assert.equal(teamMatchSide({ name: '' }, match('1', { home_team_name: '' })), null);
});

test('library sorts by match day, selects the opponent and never mixes teams', () => {
    const entries = teamMatchEntries({ name: 'Vasco', logo: logo(2) }, [match('old', { match_date: '2026-10-01' }), match('new', { match_date: '2026-11-10' }), match('unrelated', { away_team_name: 'Outro', away_team_logo: logo(3) })]);
    assert.deepEqual(entries.map(e => e.id), ['new', 'old']);
    assert.equal(entries[0].opponent, 'Atlético-MG');
    assert.equal(entries[0].opponentLogo, logo(1));
    assert.equal(entries[0].side, 'away');
});

test('player mentions include the bench, avoid phase duplicates and retain individual notes', () => {
    const player = { id: 1, name: 'Jogador', number: 14, position: { x: 50, y: 50 }, note: 'Observação' };
    const players = teamPlayers({ homePlayersDef: [player], homePlayersOff: [{ ...player, note: '' }], homeSubstitutes: [{ ...player, id: 2 }], awayPlayersDef: [], awayPlayersOff: [], awaySubstitutes: [] }, 'home');
    assert.equal(players.length, 2);
    assert.equal(players[0].note, 'Observação');
});

test('library reads all pages and always restricts queries to the signed-in owner', async () => {
    responses.push({ data: Array.from({ length: 500 }, (_, i) => match(String(i))), error: null }, { data: [match('last')], error: null });
    const entries = await getTeamMatchLibrary({ name: 'Vasco', logo: logo(2) });
    assert.equal(entries.length, 501);
    assert.deepEqual(calls.map(c => c.owner), [['user_id', 'owner'], ['user_id', 'owner']]);
    assert.deepEqual(calls.map(c => c.range), [[0, 499], [500, 999]]);
});

test('legacy databases without competition remain readable; real query errors are surfaced', async () => {
    responses.push({ data: null, error: { message: 'column competition does not exist' } }, { data: [match('legacy')], error: null });
    assert.equal((await getTeamMatchLibrary({ name: 'Vasco' })).length, 1);
    assert.ok(calls[0].fields.includes('competition'));
    assert.ok(!calls[1].fields.includes('competition'));
    responses.push({ data: null, error: new Error('unavailable') });
    await assert.rejects(getTeamMatchLibrary({ name: 'Vasco' }), /unavailable/);
});

test('unauthenticated sessions cannot query a private library', async () => {
    globalThis.teamLibraryAuth = async () => ({ data: { user: null }, error: null });
    await assert.rejects(getTeamMatchLibrary({ name: 'Vasco' }), /Entre na sua conta/);
    assert.equal(calls.length, 0);
});
