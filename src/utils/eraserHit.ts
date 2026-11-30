import type { Arrow } from '../types/Arrow';
import type { Rectangle } from '../types/Rectangle';
import type { FieldDrawing } from '../types/FieldDrawing';
import { ellipseRadii } from './fieldDrawings.ts';

/**
 * Borracha em círculo: acha os desenhos que encostam em qualquer ponto do círculo.
 * Tudo em pixels do campo (x para a direita, y para baixo), já na orientação da tela.
 */
export interface EraserTarget {
    arrows: string[];
    rectangles: string[];
    drawings: string[];
}

type Pt = { x: number; y: number };

/** Distância do ponto ao segmento. */
export function distanceToSegment(p: Pt, a: Pt, b: Pt): number {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Distância do ponto ao retângulo preenchido (0 se estiver dentro). */
export function distanceToRect(p: Pt, left: number, top: number, right: number, bottom: number): number {
    return Math.hypot(Math.max(left - p.x, 0, p.x - right), Math.max(top - p.y, 0, p.y - bottom));
}

export function findErased(
    center: Pt,
    eraserRadius: number,
    size: { width: number; height: number },
    vertical: boolean,
    items: { arrows: Arrow[]; rectangles: Rectangle[]; drawings: FieldDrawing[] },
): EraserTarget {
    const { width, height } = size;
    // Coordenadas guardadas (0-100) -> pixels, como o campo desenha.
    const toPx = (x: number, y: number): Pt => {
        const v = vertical ? { x: 100 - y, y: x } : { x, y };
        return { x: v.x / 100 * width, y: v.y / 100 * height };
    };
    const shortSide = Math.min(width, height);
    const result: EraserTarget = { arrows: [], rectangles: [], drawings: [] };

    for (const a of items.arrows) {
        if (distanceToSegment(center, toPx(a.startX, a.startY), toPx(a.endX, a.endY)) <= eraserRadius + 1) result.arrows.push(a.id);
    }
    for (const r of items.rectangles) {
        const p1 = toPx(r.startX, r.startY), p2 = toPx(r.endX, r.endY);
        const d = distanceToRect(center, Math.min(p1.x, p2.x), Math.min(p1.y, p2.y), Math.max(p1.x, p2.x), Math.max(p1.y, p2.y));
        if (d <= eraserRadius) result.rectangles.push(r.id);
    }
    for (const d of items.drawings) {
        if (d.type === 'line') {
            if (distanceToSegment(center, toPx(d.startX, d.startY), toPx(d.endX, d.endY)) <= eraserRadius + 1.5) result.drawings.push(d.id);
        } else if (d.type === 'circle') {
            // Elipse preenchida: apaga por dentro e pela beirada.
            const c = toPx(d.x, d.y);
            const { along, across } = ellipseRadii(d);
            const rx = (vertical ? across : along) * shortSide / 100;
            const ry = (vertical ? along : across) * shortSide / 100;
            const dx = center.x - c.x, dy = center.y - c.y;
            const scaled = Math.hypot(dx / rx, dy / ry);
            const edgeGap = scaled <= 1 ? 0 : Math.hypot(dx, dy) * (1 - 1 / scaled);
            if (edgeGap <= eraserRadius + 1.5) result.drawings.push(d.id);
        } else {
            const p = toPx(d.x, d.y);
            const fontSize = Math.max(12, shortSide * 0.027);
            const textWidth = d.content.length * fontSize * 0.6;
            if (distanceToRect(center, p.x, p.y, p.x + textWidth, p.y + fontSize * 1.25) <= eraserRadius) result.drawings.push(d.id);
        }
    }
    return result;
}

export const hasErased = (t: EraserTarget) => t.arrows.length + t.rectangles.length + t.drawings.length > 0;