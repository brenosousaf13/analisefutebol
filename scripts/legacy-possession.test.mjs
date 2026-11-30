import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
    resolve(specifier, context, next) {
        if (context.parentURL?.includes('/src/') && specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) {
            return next(`${specifier}.ts`, context);
        }
        return next(specifier, context);
    },
});

const { splitLegacyPossession, collectHiddenPhases, hiddenPhasesFor, awayPossessionTabId } =
    await import('../src/utils/legacyScenes.ts');
const { buildAnalysisSavePayload } = await import('../src/services/analysisSavePayload.ts');
const { readAnalysisMetadata } = await import('../src/utils/analysisMetadata.ts');

const ANALYSIS_ID = '20000000-0000-4000-8000-000000000001';
const BOARD_ID = '20000000-0000-4000-8000-0000000000b1';

const player = (id, x, y, extra = {}) => ({ id, name: `Jogador ${id}`, number: id, position: { x, y }, ...extra });
const arrow = (id, x) => ({ id, startX: x, startY: 10, endX: x + 5, endY: 20, color: '#fff' });
const rect = (id, x) => ({ id, startX: x, startY: 10, endX: x + 5, endY: 20, color: '#0f0', opacity: 0.3 });

/** Analise da epoca do switcher: as duas posses editadas, mais fases ofensivas do editor antigo. */
function switcherEraAnalysis() {
    const scene = (shift) => ({
        fieldDrawings: [],
        // posse do mandante (a que o editor mostra hoje)
        homePlayersOff: [player(1, 30 + shift, 50, { note: 'nota do 1' }), player(2, 40 + shift, 40)],
        awayPlayersDef: [player(11, 60 + shift, 50), player(12, 70 + shift, 40)],
        homeArrowsDef: [arrow('h1', 10 + shift)],
        homeRectanglesDef: [rect('hr1', 15 + shift)],
        // posse do visitante (escondida desde a retirada do switcher)
        awayPlayersOff: [player(11, 45 + shift, 55), player(12, 35 + shift, 45)],
        homePlayersDef: [player(1, 20 + shift, 50, { note: 'nota do 1' }), player(2, 25 + shift, 40)],
        awayArrowsDef: [arrow('a1', 50 + shift), arrow('a2', 55 + shift)],
        awayRectanglesDef: [rect('ar1', 60 + shift)],
        // fases ofensivas do editor antigo (Analysis.tsx)
        homeArrowsOff: [arrow('ho1', 70 + shift)],
        awayArrowsOff: [arrow('ao1', 75 + shift)],
        homeRectanglesOff: [rect('hro1', 80 + shift)],
        awayRectanglesOff: [rect('aro1', 85 + shift)],
        homeSubstitutes: [player(5, 0, 0)],
        awaySubstitutes: [player(15, 0, 0)],
        homeBallDef: { x: 50, y: 50 }, homeBallOff: { x: 40, y: 45 },
        awayBallDef: { x: 50, y: 50 }, awayBallOff: { x: 62, y: 38 },
    });
    return {
        id: ANALYSIS_ID,
        homeTeam: 'Flamengo', awayTeam: 'Palmeiras',
        homeTeamColor: '#f00', awayTeamColor: '#0a0',
        events: [{ type: 'goal', player_name: 'Jogador 1' }, { type: '_meta', videoUrl: 'https://youtu.be/x', coachNotes: { home: 'a', away: 'b' } }],
        ...scene(0),
        boards: [{ id: BOARD_ID, title: 'Contra-ataque', order: 1, ...scene(1) }],
    };
}

const rowKey = r => JSON.stringify(r);
/** Tudo o que o salvamento grava (jogadores, setas, retangulos) de cada cena existente. */
function storedRows(data) {
    const p = buildAnalysisSavePayload(data);
    return { p, rows: new Set([...p.players, ...p.arrows, ...p.rectangles].map(rowKey)) };
}

test('cria a aba da posse do visitante para a raiz e para cada cena', () => {
    const split = splitLegacyPossession(switcherEraAnalysis());
    assert.deepEqual(split.boards.map(b => b.title), [
        'Posse Palmeiras', 'Contra-ataque', 'Contra-ataque · Palmeiras',
    ]);
    assert.deepEqual(split.boards.map(b => b.order), [1, 2, 3]);

    const rootTab = split.boards[0];
    assert.equal(rootTab.id, awayPossessionTabId(ANALYSIS_ID, null));
    // o campo desenha homePlayersOff + awayPlayersDef: precisam ser a posse do visitante
    assert.deepEqual(rootTab.homePlayersOff.map(p => p.position), [{ x: 20, y: 50 }, { x: 25, y: 40 }]);
    assert.deepEqual(rootTab.awayPlayersDef.map(p => p.position), [{ x: 45, y: 55 }, { x: 35, y: 45 }]);
    assert.deepEqual(rootTab.homeArrowsDef.map(a => a.id), ['a1', 'a2']);
    assert.deepEqual(rootTab.homeRectanglesDef.map(r => r.id), ['ar1']);
    assert.deepEqual(rootTab.homeBallOff, { x: 62, y: 38 });
    assert.equal(rootTab.homePlayersOff[0].note, 'nota do 1');
    assert.equal(rootTab.homeSubstitutes.length, 1);
});

test('nada que ja estava gravado some ao salvar depois da conversao', () => {
    const original = switcherEraAnalysis();
    const before = storedRows(original);
    const split = splitLegacyPossession(original);
    const after = storedRows(split);

    for (const row of before.rows) assert.ok(after.rows.has(row), `linha perdida: ${row}`);
    // as cenas originais continuam iguais, inclusive a posse do visitante e as fases ofensivas
    assert.deepEqual(split.boards[1], { ...original.boards[0], order: 2 });
    for (const key of ['homePlayersDef', 'awayPlayersOff', 'awayArrowsDef', 'awayRectanglesDef', 'homeArrowsOff', 'awayRectanglesOff', 'awayBallOff']) {
        assert.deepEqual(split[key], original[key], key);
    }
    // eventos, video e notas do tecnico preservados; marca adicionada
    const meta = readAnalysisMetadata(split.events);
    assert.equal(meta.videoUrl, 'https://youtu.be/x');
    assert.deepEqual(meta.coachNotes, { home: 'a', away: 'b' });
    assert.equal(meta.possessionSplit, true);
    assert.ok(split.events.some(e => e.type === 'goal'));
    // bola da raiz continua gravada
    assert.deepEqual(after.p.analysis.away_ball_off, { x: 62, y: 38 });
});

test('a conversao nao roda de novo e respeita aba apagada', () => {
    const once = splitLegacyPossession(switcherEraAnalysis());
    const twice = splitLegacyPossession(once);
    assert.equal(twice.boards.length, once.boards.length);

    const withoutTab = { ...once, boards: once.boards.filter(b => b.title !== 'Posse Palmeiras') };
    assert.equal(splitLegacyPossession(withoutTab).boards.length, 2);
});

test('depois de salvar e reabrir, a aba da raiz volta com a bola do visitante', () => {
    const split = splitLegacyPossession(switcherEraAnalysis());
    // como o banco devolve: cenas herdam a bola da raiz
    const reloaded = {
        ...split,
        boards: split.boards.map(b => ({ ...b, homeBallOff: split.homeBallOff, awayBallOff: split.awayBallOff })),
    };
    const reopened = splitLegacyPossession(reloaded);
    assert.deepEqual(reopened.boards[0].homeBallOff, { x: 62, y: 38 });
    assert.deepEqual(reopened.boards[1].homeBallOff, split.homeBallOff);
});

test('cena cuja posse do visitante e igual a do mandante nao ganha aba', () => {
    const same = [player(1, 30, 50)];
    const other = [player(11, 60, 50)];
    const analysis = {
        id: ANALYSIS_ID, homeTeam: 'A', awayTeam: 'B', events: [],
        homePlayersOff: same, homePlayersDef: same, awayPlayersDef: other, awayPlayersOff: other,
        homeSubstitutes: [], awaySubstitutes: [],
        homeArrowsDef: [arrow('h', 1)], awayArrowsDef: [], homeRectanglesDef: [], awayRectanglesDef: [],
        homeBallOff: { x: 50, y: 50 }, awayBallOff: { x: 50, y: 50 },
        boards: [],
    };
    const split = splitLegacyPossession(analysis);
    assert.equal(split.boards.length, 0);
    assert.equal(readAnalysisMetadata(split.events).possessionSplit, true);
});

test('fases ofensivas voltam no salvamento do editor, cena a cena', () => {
    const original = switcherEraAnalysis();
    const hidden = collectHiddenPhases(original);
    assert.deepEqual(hiddenPhasesFor(hidden, null).homeArrowsOff.map(a => a.id), ['ho1']);
    assert.deepEqual(hiddenPhasesFor(hidden, BOARD_ID).awayRectanglesOff.map(r => r.id), ['aro1']);
    // aba criada agora nao tem fase ofensiva escondida
    assert.deepEqual(hiddenPhasesFor(hidden, awayPossessionTabId(ANALYSIS_ID, null)), {
        homeArrowsOff: [], awayArrowsOff: [], homeRectanglesOff: [], awayRectanglesOff: [],
    });
});
