import { v5 as uuidv5 } from 'uuid';
import type { AnalysisBoard, AnalysisData } from '../services/analysisService';
import type { Arrow } from '../types/Arrow';
import type { Player } from '../types/Player';
import type { Rectangle } from '../types/Rectangle';
import { eventsWithMetadata, readAnalysisMetadata } from './analysisMetadata.ts';

/*
 * Conteudo que o editor atual nao desenha, mas que usuarios ja produziram.
 *
 * 1. Fases "ofensivas" (homeArrowsOff etc.): gravadas pelo editor antigo
 *    (Analysis.tsx). O editor completo nao as mostra, e o salvamento apaga e
 *    regrava tudo; por isso elas sao guardadas na carga e devolvidas no save.
 * 2. Posse do visitante (epoca do switcher): awayPlayersOff + homePlayersDef,
 *    awayArrowsDef, awayRectanglesDef, awayBallOff. Vira uma aba propria,
 *    montada so em memoria. A cena original nao e alterada.
 */

type Scene = Omit<AnalysisBoard, 'id' | 'title' | 'order'>;
type Ball = { x: number; y: number } | undefined;

export interface HiddenPhases {
    homeArrowsOff: Arrow[];
    awayArrowsOff: Arrow[];
    homeRectanglesOff: Rectangle[];
    awayRectanglesOff: Rectangle[];
}

const ROOT = '__root__';
const sceneKey = (boardId: string | null) => boardId ?? ROOT;

const hiddenOf = (scene: Partial<Scene>): HiddenPhases => ({
    homeArrowsOff: [...(scene.homeArrowsOff ?? [])],
    awayArrowsOff: [...(scene.awayArrowsOff ?? [])],
    homeRectanglesOff: [...(scene.homeRectanglesOff ?? [])],
    awayRectanglesOff: [...(scene.awayRectanglesOff ?? [])],
});

/** Fases ofensivas de cada cena, para serem regravadas como vieram. */
export function collectHiddenPhases(data: AnalysisData): Record<string, HiddenPhases> {
    const result: Record<string, HiddenPhases> = { [ROOT]: hiddenOf(data) };
    for (const board of data.boards ?? []) result[sceneKey(board.id)] = hiddenOf(board);
    return result;
}

export function hiddenPhasesFor(map: Record<string, HiddenPhases>, boardId: string | null): HiddenPhases {
    return hiddenOf(map[sceneKey(boardId)] ?? {});
}

// ── Posse do visitante ───────────────────────────────────────────────────

export const POSSESSION_SPLIT_META = 'possessionSplit';
export const POSSESSION_TABS_META = 'possessionTabs';

const NAMESPACE = '5b0f7d2e-3c1a-4f6b-9a8e-1d2c3b4a5f60';
/** Mesmo id no editor, na visualizacao e no link publico, e estavel entre aberturas. */
export const awayPossessionTabId = (analysisId: string, sourceBoardId: string | null) =>
    uuidv5(`zona14:posse-visitante:${sceneKey(sourceBoardId)}`, uuidv5(analysisId, NAMESPACE));

const EPS = 0.01;
const sameBall = (a: Ball, b: Ball) =>
    (!a && !b) || (!!a && !!b && Math.abs(a.x - b.x) < EPS && Math.abs(a.y - b.y) < EPS);

/** Mesmos jogadores, cada um na mesma posicao. */
function samePositions(a: Player[] = [], b: Player[] = []) {
    if (a.length !== b.length) return false;
    const byId = new Map(b.map(p => [p.id, p]));
    return a.every(p => {
        const q = byId.get(p.id);
        return !!q && Math.abs(p.position.x - q.position.x) < EPS && Math.abs(p.position.y - q.position.y) < EPS;
    });
}

/**
 * A posse do visitante tem algo que a do mandante nao mostra?
 * So pula a aba quando ela seria igual a cena visivel: nada fica escondido.
 */
export function hasOwnAwayPossession(scene: Partial<Scene>, compareBall: boolean): boolean {
    if ((scene.awayArrowsDef?.length ?? 0) > 0 || (scene.awayRectanglesDef?.length ?? 0) > 0) return true;
    if (!samePositions(scene.awayPlayersOff, scene.awayPlayersDef)) return true;
    if (!samePositions(scene.homePlayersDef, scene.homePlayersOff)) return true;
    return compareBall && !!scene.awayBallOff && !sameBall(scene.awayBallOff, scene.homeBallOff);
}

const clonePlayers = (list: Player[] = []) => list.map(p => ({ ...p, position: { ...p.position } }));

/** A posse do visitante desenhada nos campos que o editor atual mostra. */
function awayPossessionScene(source: Partial<Scene>, ball: Ball): Scene {
    const home = clonePlayers(source.homePlayersDef);
    const away = clonePlayers(source.awayPlayersOff);
    return {
        fieldDrawings: [],
        homePlayersOff: home,
        homePlayersDef: clonePlayers(home),
        awayPlayersDef: away,
        awayPlayersOff: clonePlayers(away),
        homeSubstitutes: clonePlayers(source.homeSubstitutes),
        awaySubstitutes: clonePlayers(source.awaySubstitutes),
        homeArrowsDef: (source.awayArrowsDef ?? []).map(a => ({ ...a })),
        homeArrowsOff: [],
        awayArrowsDef: [],
        awayArrowsOff: [],
        homeRectanglesDef: (source.awayRectanglesDef ?? []).map(r => ({ ...r })),
        homeRectanglesOff: [],
        awayRectanglesDef: [],
        awayRectanglesOff: [],
        homeBallDef: ball,
        homeBallOff: ball,
        awayBallDef: ball,
        awayBallOff: ball,
    };
}

/** Curto, porque a aba corta em ~140px: "Posse Palmeiras", "Contra-ataque · Palmeiras". */
const tabTitle = (sourceTitle: string | null, awayTeam: string) => {
    const team = awayTeam?.trim() || 'visitante';
    return sourceTitle === null ? `Posse ${team}` : `${sourceTitle} · ${team}`;
};

/**
 * Analises da epoca do switcher: cada cena com posse do visitante propria
 * ganha, logo depois dela, uma aba com essa posse. Nada e removido nem
 * alterado nas cenas existentes; so a ordem das abas e renumerada.
 *
 * Analises ja convertidas (marca no _meta) nao sao convertidas de novo: apagar
 * a aba gerada e respeitado. A bola das abas geradas nao tem coluna propria no
 * banco (cenas herdam a bola da raiz), entao e refeita aqui a partir da
 * away_ball_off da raiz, que continua gravada.
 */
export function splitLegacyPossession(data: AnalysisData): AnalysisData {
    if (!data.id) return data;
    const meta = readAnalysisMetadata(data.events ?? []);
    const awayBall = data.awayBallOff;

    if (meta[POSSESSION_SPLIT_META]) {
        const tabs = meta[POSSESSION_TABS_META];
        const ids = new Set(tabs && typeof tabs === 'object' ? Object.keys(tabs) : []);
        if (!ids.size || !awayBall) return data;
        return {
            ...data,
            boards: (data.boards ?? []).map(b => ids.has(b.id)
                ? { ...b, homeBallDef: awayBall, homeBallOff: awayBall, awayBallDef: awayBall, awayBallOff: awayBall }
                : b),
        };
    }

    const sorted = [...(data.boards ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const out: AnalysisBoard[] = [];
    const created: Record<string, string> = {};
    const used = new Set(sorted.map(b => b.id));

    const addTab = (source: Partial<Scene>, sourceId: string | null, title: string | null, compareBall: boolean) => {
        if (!hasOwnAwayPossession(source, compareBall)) return;
        const id = awayPossessionTabId(data.id!, sourceId);
        if (used.has(id)) return;
        used.add(id);
        created[id] = sceneKey(sourceId);
        out.push({ id, title: tabTitle(title, data.awayTeam), order: 0, ...awayPossessionScene(source, awayBall ?? data.homeBallOff) });
    };

    // A bola so e conteudo da raiz: as cenas extras herdam a da raiz.
    addTab(data, null, null, true);
    for (const board of sorted) {
        out.push(board);
        addTab(board, board.id, board.title, false);
    }

    const marked = eventsWithMetadata(data.events ?? [], {
        [POSSESSION_SPLIT_META]: true,
        ...(Object.keys(created).length ? { [POSSESSION_TABS_META]: created } : {}),
    });
    if (!Object.keys(created).length) return { ...data, events: marked };

    return {
        ...data,
        events: marked,
        boards: out.map((board, index) => ({ ...board, order: index + 1 })),
    };
}

/** Marca que vai em toda analise salva pela versao sem switcher. */
export const possessionSplitMetadata = { [POSSESSION_SPLIT_META]: true };
