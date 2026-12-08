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

// As cinco cores de desenho do design system (--draw-*). Fixas: o campo é igual nos dois temas.
// Desenhos antigos guardam a cor que tinham (branco, preto, verde...) e continuam assim.
export const DRAWING_COLORS = [
    { name: 'Lima', value: '#b8f03c' },
    { name: 'Branco', value: '#f2f2f2' },
    { name: 'Amarelo', value: '#ffd23f' },
    { name: 'Vermelho', value: '#ff5a50' },
    { name: 'Azul', value: '#4aa8ff' },
] as const;

export const DEFAULT_DRAWING_COLORS: DrawingColors = {
    arrow: '#b8f03c', line: '#b8f03c', rectangle: '#b8f03c', circle: '#b8f03c', text: '#b8f03c',
};
