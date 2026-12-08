import assert from 'node:assert/strict';
import { test } from 'node:test';

const { lineupToPlayers } = await import('../src/utils/lineupToPlayers.ts');

// 4-3-3 como a API-Football devolve: linha 1 = goleiro, colunas da esquerda para a direita do time.
const g = (id, grid, pos) => ({ player: { id, name: `J${id}`, number: id, grid, pos } });
const lineup = {
    startXI: [
        g(1, '1:1', 'G'),
        g(2, '2:1', 'D'), g(3, '2:2', 'D'), g(4, '2:3', 'D'), g(5, '2:4', 'D'),
        g(6, '3:1', 'M'), g(7, '3:2', 'M'), g(8, '3:3', 'M'),
        g(9, '4:1', 'F'), g(10, '4:2', 'F'), g(11, '4:3', 'F'),
    ],
};

const byId = (players) => Object.fromEntries(players.map(p => [p.id, p.position]));

test('mandante: gira no sentido horario (defesa a esquerda, coluna 1 no topo)', () => {
    const p = byId(lineupToPlayers(lineup, 'home'));
    // goleiro perto do gol esquerdo, no meio da largura
    assert.ok(p[1].x < 10);
    assert.equal(p[1].y, 50);
    // a profundidade cresce da defesa para o ataque
    assert.ok(p[1].x < p[2].x && p[2].x < p[6].x && p[6].x < p[9].x);
    // atacando para a direita, a esquerda do time (coluna 1) fica em cima
    assert.ok(p[2].y < p[3].y && p[3].y < p[4].y && p[4].y < p[5].y);
    assert.ok(p[9].y < p[10].y && p[10].y < p[11].y);
    // tudo na metade do mandante
    assert.ok(Object.values(p).every(pos => pos.x < 50));
});

test('visitante: gira no sentido anti-horario (defesa a direita, coluna 1 embaixo)', () => {
    const p = byId(lineupToPlayers(lineup, 'away'));
    assert.ok(p[1].x > 90);
    assert.equal(p[1].y, 50);
    assert.ok(p[1].x > p[2].x && p[2].x > p[6].x && p[6].x > p[9].x);
    // atacando para a esquerda, a esquerda do time (coluna 1) fica embaixo
    assert.ok(p[2].y > p[3].y && p[3].y > p[4].y && p[4].y > p[5].y);
    assert.ok(Object.values(p).every(pos => pos.x > 50));
});

test('visitante e o espelho em ponto do mandante', () => {
    const h = byId(lineupToPlayers(lineup, 'home'));
    const a = byId(lineupToPlayers(lineup, 'away'));
    for (const id of Object.keys(h)) {
        assert.ok(Math.abs(a[id].x - (100 - h[id].x)) < 1e-9);
        assert.ok(Math.abs(a[id].y - (100 - h[id].y)) < 1e-9);
    }
});

test('sem lado informado usa o mandante', () => {
    assert.deepEqual(lineupToPlayers(lineup), lineupToPlayers(lineup, 'home'));
});
