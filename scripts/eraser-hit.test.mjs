import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findErased, distanceToSegment } from '../src/utils/eraserHit.ts';

const size = { width: 1000, height: 500 };
const none = { arrows: [], rectangles: [], drawings: [] };

test('distancia ao segmento usa o ponto mais proximo', () => {
    assert.equal(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 }), 3);
    assert.equal(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 }), 5);
});

test('encostar so a borda do circulo da borracha apaga a seta', () => {
    const arrow = { id: 'a', startX: 10, startY: 50, endX: 50, endY: 50 }; // y = 250px, de x=100 a x=500
    assert.deepEqual(findErased({ x: 300, y: 266 }, 18, size, false, { ...none, arrows: [arrow] }).arrows, ['a']);
    assert.deepEqual(findErased({ x: 300, y: 290 }, 18, size, false, { ...none, arrows: [arrow] }).arrows, []);
});

test('retangulo preenchido e apagado por dentro e pela beirada', () => {
    const rect = { id: 'r', startX: 20, startY: 20, endX: 40, endY: 60, color: '#fff', opacity: 0.3 };
    assert.deepEqual(findErased({ x: 300, y: 200 }, 18, size, false, { ...none, rectangles: [rect] }).rectangles, ['r']);
    assert.deepEqual(findErased({ x: 190, y: 200 }, 18, size, false, { ...none, rectangles: [rect] }).rectangles, ['r']);
    assert.deepEqual(findErased({ x: 150, y: 200 }, 18, size, false, { ...none, rectangles: [rect] }).rectangles, []);
});

test('elipse preenchida apaga por dentro e pela beirada, e respeita os dois eixos', () => {
    const circle = { id: 'c', type: 'circle', color: '#fff', x: 50, y: 50, radius: 20 }; // circulo de 100px
    assert.deepEqual(findErased({ x: 500, y: 250 }, 18, size, false, { ...none, drawings: [circle] }).drawings, ['c']);
    assert.deepEqual(findErased({ x: 700, y: 250 }, 18, size, false, { ...none, drawings: [circle] }).drawings, []);
    const ellipse = { ...circle, radius: 40, radiusY: 10 }; // 200px ao longo do comprimento, 50px na largura
    assert.deepEqual(findErased({ x: 690, y: 250 }, 18, size, false, { ...none, drawings: [ellipse] }).drawings, ['c']);
    assert.deepEqual(findErased({ x: 500, y: 340 }, 18, size, false, { ...none, drawings: [ellipse] }).drawings, []);
});

test('orientacao vertical converte as coordenadas guardadas', () => {
    const line = { id: 'l', type: 'line', color: '#fff', startX: 10, startY: 50, endX: 10, endY: 50 };
    // vertical: x visual = 100 - y = 50% , y visual = x = 10%
    assert.deepEqual(findErased({ x: 500, y: 50 }, 10, size, true, { ...none, drawings: [line] }).drawings, ['l']);
});