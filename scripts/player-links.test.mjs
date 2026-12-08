import assert from 'node:assert/strict';
import { test } from 'node:test';

const { drawingsLinkedToPlayer } = await import('../src/utils/playerLinks.ts');

const player = (key, x, y) => ({ key, x, y });
const start = (key, x, y) => ({ key, x, y });

test('desenho que comeca sobre o jogador fica vinculado a ele', () => {
    const players = [player('p1', 100, 100), player('p2', 400, 300)];
    const starts = [start('arrow:a', 108, 95), start('line:l', 405, 310)];
    assert.deepEqual(drawingsLinkedToPlayer('p1', players, starts, 20), ['arrow:a']);
    assert.deepEqual(drawingsLinkedToPlayer('p2', players, starts, 20), ['line:l']);
});

test('desenho que comeca longe de qualquer jogador nao e vinculado', () => {
    const players = [player('p1', 100, 100)];
    const starts = [start('arrow:a', 200, 200)];
    assert.deepEqual(drawingsLinkedToPlayer('p1', players, starts, 20), []);
});

test('com jogadores sobrepostos, so o mais proximo leva o desenho', () => {
    const players = [player('p1', 100, 100), player('p2', 110, 100)];
    const starts = [start('arrow:a', 109, 100)];
    assert.deepEqual(drawingsLinkedToPlayer('p1', players, starts, 20), []);
    assert.deepEqual(drawingsLinkedToPlayer('p2', players, starts, 20), ['arrow:a']);
});

test('o limite do raio e inclusivo', () => {
    const players = [player('p1', 0, 0)];
    assert.deepEqual(drawingsLinkedToPlayer('p1', players, [start('a', 20, 0)], 20), ['a']);
    assert.deepEqual(drawingsLinkedToPlayer('p1', players, [start('a', 20.5, 0)], 20), []);
});

test('varios desenhos no mesmo jogador', () => {
    const players = [player('p1', 50, 50)];
    const starts = [start('a', 50, 50), start('b', 55, 45), start('c', 300, 300)];
    assert.deepEqual(drawingsLinkedToPlayer('p1', players, starts, 20), ['a', 'b']);
});
