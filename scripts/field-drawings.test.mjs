import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAnalysisSavePayload } from '../src/services/analysisSavePayload.ts';
import { sharedAnalysisFromPayload } from '../src/services/sharedAnalysisData.ts';
import { readAnalysisMetadata } from '../src/utils/analysisMetadata.ts';
import { readFieldDrawings, eventsWithFieldDrawings, moveFieldDrawing } from '../src/utils/fieldDrawings.ts';

const line = { id: 'line-1', type: 'line', color: '#FFFFFF', startX: 15.5, startY: 20, endX: 72.25, endY: 40 };
const circle = { id: 'circle-1', type: 'circle', color: '#EF4444', x: 60, y: 50.5, radius: 12.25 };
const text = { id: 'text-1', type: 'text', color: '#000000', x: 28, y: 31, content: '<script>texto literal</script>' };
const emptyScene = { homePlayersDef: [], homePlayersOff: [], awayPlayersDef: [], awayPlayersOff: [], homeSubstitutes: [], awaySubstitutes: [] };
const input = () => ({ ...emptyScene, homeTeam: 'Casa', awayTeam: 'Fora', tags: [], fieldDrawings: [line, circle, text],
    events: [{ type: 'goal', player_name: 'Jogador' }, { type: '_meta', videoUrl: 'video-legado', coachNotes: { home: 'Técnico' }, future: 'preservar' }],
    boards: [{ ...emptyScene, id: 'cena-local', title: 'Cena 1', order: 1, fieldDrawings: [{ ...text, content: 'Cena separada' }] }],
});

test('save and public read retain drawings per scene, colors, literal text and legacy metadata', () => {
    const data = input();
    const original = structuredClone(data);
    const payload = buildAnalysisSavePayload(data);
    const loaded = sharedAnalysisFromPayload({ ...payload, analysis: { ...payload.analysis, id: payload.id } });
    assert.deepEqual(loaded.fieldDrawings, data.fieldDrawings);
    assert.deepEqual(loaded.boards[0].fieldDrawings, data.boards[0].fieldDrawings);
    assert.notEqual(payload.boards[0].id, 'cena-local');
    assert.equal(readAnalysisMetadata(loaded.events).videoUrl, 'video-legado');
    assert.equal(readAnalysisMetadata(loaded.events).future, 'preservar');
    assert.deepEqual(readAnalysisMetadata(loaded.events).coachNotes, { home: 'Técnico' });
    assert.equal(loaded.events.filter(e => e.type === 'goal').length, 1);
    assert.deepEqual(data, original);
});

test('duplicating remaps scene IDs and keeps their drawings attached', () => {
    const first = buildAnalysisSavePayload(input());
    const loaded = sharedAnalysisFromPayload({ ...first, analysis: { ...first.analysis, id: first.id } });
    const copy = buildAnalysisSavePayload({ ...loaded, id: undefined });
    assert.notEqual(copy.boards[0].id, first.boards[0].id);
    assert.deepEqual(readFieldDrawings(copy.analysis.events, copy.boards[0].id), loaded.boards[0].fieldDrawings);
    assert.deepEqual(readFieldDrawings(copy.analysis.events, first.boards[0].id), []);
});

test('clearing drawings and deleting a scene remove stale metadata without affecting the video', () => {
    const first = buildAnalysisSavePayload(input());
    const cleared = buildAnalysisSavePayload({ ...input(), id: first.id, events: first.analysis.events, fieldDrawings: [], boards: [] });
    assert.deepEqual(readFieldDrawings(cleared.analysis.events), []);
    assert.deepEqual(readFieldDrawings(cleared.analysis.events, first.boards[0].id), []);
    assert.equal(readAnalysisMetadata(cleared.analysis.events).videoUrl, 'video-legado');
});

test('old callers preserve metadata, and invalid or absent drawing data stays readable', () => {
    const events = [{ type: '_meta', fieldDrawings: { root: [line, {}, { ...circle, radius: -2 }, { ...text, x: 'invalid' }], boards: null } }];
    assert.deepEqual(readFieldDrawings(events), [line]);
    assert.deepEqual(readFieldDrawings(events, 'missing'), []);
    assert.deepEqual(readFieldDrawings(), []);
    assert.equal(eventsWithFieldDrawings(events, undefined, [], []), events);
    assert.equal(eventsWithFieldDrawings(undefined, undefined, [], []), undefined);
    const legacy = [{ type: '_meta', videoUrl: 'video-legado' }];
    assert.equal(eventsWithFieldDrawings(legacy, [], [{ id: 'scene', fieldDrawings: [] }], ['scene']), legacy);
});

test('moving shapes preserves percent geometry, size, color and text', () => {
    assert.deepEqual(moveFieldDrawing(line, 5, -2), { ...line, startX: 20.5, endX: 77.25, startY: 18, endY: 38 });
    assert.deepEqual(moveFieldDrawing(circle, -10, 3), { ...circle, x: 50, y: 53.5 });
    assert.deepEqual(moveFieldDrawing(text, 4, 8), { ...text, x: 32, y: 39 });
});
