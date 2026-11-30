import type { FieldDrawing } from '../types/FieldDrawing';
import { readAnalysisMetadata, eventsWithMetadata } from './analysisMetadata.ts';

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string, unknown> : {};

/** Leitura tolerante a analises antigas e metadados incompletos. */
export function readFieldDrawings(events: readonly unknown[] = [], boardId: string | null = null): FieldDrawing[] {
    const scenes = record(readAnalysisMetadata(events).fieldDrawings);
    const items = boardId === null ? scenes.root : record(scenes.boards)[boardId];
    if (!Array.isArray(items)) return [];
    return items.filter((item): item is FieldDrawing => {
        const d = record(item);
        if (typeof d.id !== 'string' || typeof d.color !== 'string') return false;
        if (d.type === 'line') return [d.startX, d.startY, d.endX, d.endY].every(finite);
        if (!finite(d.x) || !finite(d.y)) return false;
        if (d.type === 'circle') return finite(d.radius) && d.radius > 0;
        return d.type === 'text' && typeof d.content === 'string';
    });
}

/** Usa o JSON existente; nenhuma migration ou mudanca no banco e necessaria. */
export function eventsWithFieldDrawings<T extends { type?: string }>(
    events: readonly T[] | undefined,
    root: FieldDrawing[] | undefined,
    boards: readonly { id: string; fieldDrawings?: FieldDrawing[] }[],
    savedBoardIds: readonly string[],
) {
    if (root === undefined && !boards.some(b => b.fieldDrawings !== undefined)) return events;
    if (!root?.length && !boards.some(b => b.fieldDrawings?.length) && !('fieldDrawings' in readAnalysisMetadata(events ?? []))) return events;
    return eventsWithMetadata(events ?? [], {
        fieldDrawings: {
            root: root ?? readFieldDrawings(events),
            boards: Object.fromEntries(boards.map((board, i) => [savedBoardIds[i], board.fieldDrawings ?? readFieldDrawings(events, board.id)])),
        },
    });
}

/** Semi-eixos da elipse: desenhos antigos nao tem `radiusY` e continuam circulos. */
export function ellipseRadii(drawing: { radius: number; radiusY?: number }): { along: number; across: number } {
    return { along: drawing.radius, across: finite(drawing.radiusY) && drawing.radiusY > 0 ? drawing.radiusY : drawing.radius };
}

export function moveFieldDrawing(drawing: FieldDrawing, dx: number, dy: number): FieldDrawing {
    return drawing.type === 'line'
        ? { ...drawing, startX: drawing.startX + dx, startY: drawing.startY + dy, endX: drawing.endX + dx, endY: drawing.endY + dy }
        : { ...drawing, x: drawing.x + dx, y: drawing.y + dy };
}
