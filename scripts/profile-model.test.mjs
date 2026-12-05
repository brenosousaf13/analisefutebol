import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    ageFromBirth, buildPlayerProfile, buildTeamPlayers, matchRow, nameMatches, parseTeamRef, playerProfilePath, positionGroup,
    resolveTeam, sideOf, teamLogoId, teamNotes, teamProfilePath,
} from '../src/utils/profileModel.ts';

const logo = id => `https://media.api-sports.io/football/teams/${id}.png`;
const analysis = (id, home, away, extra = {}) => ({
    id, titulo: `${home} x ${away}`, tipo: 'analise_completa', status: 'rascunho',
    home_team_name: home, away_team_name: away, home_team_logo: '', away_team_logo: '',
    home_score: 0, away_score: 0, created_at: '2026-11-10T12:00:00Z', updated_at: '2026-11-11T12:00:00Z', ...extra,
});
const A1 = analysis('a1', 'Atlético Mineiro', 'Palmeiras', { home_team_logo: logo(1062), away_team_logo: logo(121), home_score: 1, away_score: 2, created_at: '2026-11-29T12:00:00Z' });
const A2 = analysis('a2', 'Flamengo', 'Atletico Mineiro', { away_team_logo: logo(1062), home_score: 0, away_score: 0, created_at: '2026-11-20T12:00:00Z' });
// mesmo time gravado sem o escudo da API (análise livre antiga)
const A3 = analysis('a3', 'Atlético Mineiro', 'Cruzeiro', { home_score: 2, away_score: 2, created_at: '2026-10-01T12:00:00Z' });
const A4 = analysis('a4', 'Bahia', 'Vitória', { created_at: '2026-09-01T12:00:00Z' });
const ANALYSES = [A4, A3, A2, A1];

test('endereço do perfil do time: id do escudo ou nome', () => {
    assert.equal(teamLogoId(logo(1062)), 1062);
    assert.equal(teamProfilePath({ name: 'Atlético Mineiro', logo: logo(1062) }), '/time/1062');
    assert.equal(teamProfilePath({ name: 'Time da Várzea', logo: '' }), '/time/Time%20da%20V%C3%A1rzea');
    assert.equal(teamProfilePath({ name: '  ', logo: '' }), null);
    assert.deepEqual(parseTeamRef('1062'), { id: 1062 });
    assert.deepEqual(parseTeamRef('Time da Várzea'), { nameKey: 'time da varzea' });
});

test('resolveTeam junta as análises pelo id e pelo nome, da mais recente para a mais antiga', () => {
    const r = resolveTeam({ id: 1062 }, ANALYSES);
    assert.equal(r.team.name, 'Atlético Mineiro');
    assert.deepEqual(r.matches.map(m => [m.analysis.id, m.side]), [['a1', 'home'], ['a2', 'away'], ['a3', 'home']]);
    assert.equal(resolveTeam({ id: 999 }, ANALYSES), null);
    // escudo de outro time com o mesmo nome não entra
    assert.equal(sideOf({ id: 1062, nameKey: 'palmeiras' }, A1), 'home');
});

test('placar e resultado do ponto de vista do time', () => {
    assert.deepEqual([matchRow(A1, 'home').score, matchRow(A1, 'home').result], ['1 × 2', 'D']);
    assert.deepEqual([matchRow(A1, 'away').score, matchRow(A1, 'away').result], ['2 × 1', 'V']);
    assert.equal(matchRow(A3, 'home').result, 'E');
    assert.equal(matchRow(A2, 'away').result, null); // 0 × 0 = sem placar, como na Biblioteca
    assert.equal(matchRow(A2, 'away').opponent, 'Flamengo');
});

const field = (analysis_id, player_id, name, team, extra = {}) => ({ analysis_id, board_id: null, player_id, name, number: 10, team, type: 'field', ...extra });

test('jogadores do time: partidas em campo e anotações só do lado dele', () => {
    const { matches } = resolveTeam({ id: 1062 }, ANALYSES);
    const rows = [
        field('a1', 10, 'Scarpa', 'home'), field('a1', 10, 'Scarpa', 'home', { board_id: 'b2' }), // duas cenas = 1 partida
        field('a2', 10, 'G. Scarpa', 'away'),
        field('a1', 7, 'Rival', 'away'), // adversário
        field('a3', 22, 'Everson', 'home', { type: 'bench' }), // só no banco
    ];
    const notes = [
        { analysis_id: 'a1', player_id: 10, name: 'Scarpa', team: 'home', note: '<p>Inverte rápido.</p>' },
        { analysis_id: 'a1', player_id: 7, name: 'Rival', team: 'away', note: 'nota do adversário' },
        { analysis_id: 'a3', player_id: 22, name: 'Everson', team: 'home', note: 'Sai bem do gol' },
    ];
    const own = teamNotes(notes, matches);
    assert.deepEqual(own.map(n => n.name), ['Scarpa', 'Everson']);
    const players = buildTeamPlayers(matches, rows, own);
    assert.deepEqual(players.map(p => [p.name, p.games, p.notes]), [['Scarpa', 2, 1], ['Everson', 0, 1]]);
    assert.equal(players[0].lastNoteText, 'Inverte rápido.');
});

test('perfil do jogador: só partidas em que esteve em campo, anotação mais completa', () => {
    const rows = [
        field('a1', 10, 'Scarpa', 'home', { note: '<p>Curta</p>' }),
        field('a1', 10, 'Scarpa', 'home', { board_id: 'b2', note: '<p>Curta</p><p>e completa</p>' }),
        field('a2', 10, 'G. Scarpa', 'away', { type: 'bench', note: 'no banco' }),
        field('a3', 10, 'Scarpa', 'home'),
        field('zzz', 10, 'Scarpa', 'home'), // análise de outra pessoa
    ];
    const p = buildPlayerProfile({ id: 10 }, rows, ANALYSES);
    assert.deepEqual(p.matches.map(m => m.analysis.id), ['a1', 'a3']);
    assert.equal(p.matches[0].noteText, 'Curta e completa');
    assert.equal(p.matches[0].teamName, 'Atlético Mineiro');
    assert.equal(p.name, 'Scarpa'); // da análise mais recente
    assert.equal(buildPlayerProfile({ id: 11 }, rows, ANALYSES), null);
});

test('jogador criado à mão: reconhecido pelo nome dentro do time', () => {
    const rows = [
        field('a3', 1730000000000, 'Zé da Base', 'home'),
        field('a4', 1730000000001, 'Zé da Base', 'home'), // homônimo em outro time
    ];
    const p = buildPlayerProfile({ name: 'ze da base', team: { id: 1062, nameKey: 'atletico mineiro' } }, rows, ANALYSES);
    assert.deepEqual(p.matches.map(m => m.analysis.id), ['a3']);
    assert.equal(playerProfilePath({ playerId: 1730000000000, name: 'Zé da Base' }, { name: 'Atlético Mineiro', logo: logo(1062) }), '/jogador/manual?nome=Z%C3%A9%20da%20Base&time=1062');
    assert.equal(playerProfilePath({ playerId: 10, name: 'Scarpa' }), '/jogador/10');
});

test('posições do elenco e busca por nome', () => {
    assert.equal(positionGroup('Goalkeeper'), 'Goleiros');
    assert.equal(positionGroup('Midfielder'), 'Meio-campistas');
    assert.equal(positionGroup(undefined), 'Outros');
    assert.ok(nameMatches('Atlético Mineiro', 'atletico'));
    assert.ok(!nameMatches('Atlético Mineiro', 'a'));
});

test('idade calculada pelo nascimento (o perfil fica guardado para sempre)', () => {
    assert.equal(ageFromBirth('1994-01-05', new Date(2026, 11, 4)), 32);
    assert.equal(ageFromBirth('1994-12-05', new Date(2026, 11, 4)), 31); // aniversário amanhã
    assert.equal(ageFromBirth('1994-12-04', new Date(2026, 11, 4)), 32);
    assert.equal(ageFromBirth(null), null);
    assert.equal(ageFromBirth('data ruim'), null);
});
