export type DrawingTool = 'arrow' | 'line' | 'rectangle' | 'circle' | 'text';
export type DrawingColors = Record<DrawingTool, string>;

interface BaseDrawing {
    id: string;
    color: string;
}

export type FieldDrawing =
    | (BaseDrawing & { type: 'line'; startX: number; startY: number; endX: number; endY: number })
    // Elipse: `radius` e `radiusY` sao os semi-eixos (em % do lado curto do campo) ao longo do
    // comprimento e da largura do campo. Sem `radiusY` (desenhos antigos) e um circulo perfeito.
    | (BaseDrawing & { type: 'circle'; x: number; y: number; radius: number; radiusY?: number })
    | (BaseDrawing & { type: 'text'; x: number; y: number; content: string });

export type NewFieldDrawing = FieldDrawing extends infer D ? D extends FieldDrawing ? Omit<D, 'id'> : never : never;

export const DRAWING_COLORS = [
    { name: 'Branco', value: '#FFFFFF' },
    { name: 'Preto', value: '#000000' },
    { name: 'Vermelho', value: '#EF4444' },
    { name: 'Amarelo', value: '#FACC15' },
    { name: 'Verde', value: '#22C55E' },
] as const;

export const DEFAULT_DRAWING_COLORS: DrawingColors = {
    arrow: '#FFFFFF', line: '#FFFFFF', rectangle: '#FFFFFF', circle: '#FFFFFF', text: '#FFFFFF',
};
