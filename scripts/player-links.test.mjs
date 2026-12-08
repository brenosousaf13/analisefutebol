import assert from 'node:assert/strict';
import { test } from 'node:test';

const { linksForPlayer } = await import('../src/utils/playerLinks.ts');

const player = (key, x, y) => ({ key, x, y });
const seg = (key, sx, sy, ex, ey) => ({ key, start: { x: sx, y: sy }, end: { x: ex, y: ey } });
const R = 20;

test('inicio sobre o jogador: o desenho inteiro vai junto', () => {
    const players = [player('p1', 100, 100), player('p2', 400, 300)];
    const segments = [seg('a', 108, 95, 250, 100), seg('l', 405, 310, 600, 50)];
    assert.deepEqual(linksForPlayer('p1', players, segments, R), [{ key: 'a', part: 'both' }]);
    assert.deepEqual(linksForPlayer('p2', players, segments, R), [{ key: 'l', part: 'both' }]);
});

test('fim sobre o jogador: o desenho inteiro vai junto', () => {
    const players = [player('p1', 300, 300)];
    const segments = [seg('a', 50, 50, 305, 292)];
    assert.deepEqual(linksForPlayer('p1', players, segments, R), [{ key: 'a', part: 'both' }]);
});

test('desenho longe de qualquer jogador nao e vinculado', () => {
    const players = [player('p1', 100, 100)];
    assert.deepEqual(linksForPlayer('p1', players, [seg('a', 200, 200, 300, 300)], R), []);
});

test('pontas em jogadores diferentes: cada jogador leva so a propria ponta', () => {
    const players = [player('a', 100, 100), player('b', 400, 100)];
    const segments = [seg('passe', 100, 100, 400, 100)];
    assert.deepEqual(linksForPlayer('a', players, segments, R), [{ key: 'passe', part: 'start' }]);
    assert.deepEqual(linksForPlayer('b', players, segments, R), [{ key: 'passe', part: 'end' }]);
});

test('as duas pontas sobre o mesmo jogador: inteiro', () => {
    const players = [player('a', 100, 100)];
    assert.deepEqual(linksForPlayer('a', players, [seg('x', 95, 100, 108, 104)], R), [{ key: 'x', part: 'both' }]);
});

test('com jogadores sobrepostos, so o mais proximo leva a ponta', () => {
    const players = [player('p1', 100, 100), player('p2', 110, 100)];
    const segments = [seg('a', 109, 100, 500, 500)];
    assert.deepEqual(linksForPlayer('p1', players, segments, R), []);
    assert.deepEqual(linksForPlayer('p2', players, segments, R), [{ key: 'a', part: 'both' }]);
});

test('o limite do raio e inclusivo', () => {
    const players = [player('p1', 0, 0)];
    assert.equal(linksForPlayer('p1', players, [seg('a', 20, 0, 500, 500)], R).length, 1);
    assert.equal(linksForPlayer('p1', players, [seg('a', 20.5, 0, 500, 500)], R).length, 0);
});
