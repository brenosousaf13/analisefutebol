import { useEffect, useRef, useState } from 'react';
import type { FieldDrawing, NewFieldDrawing } from '../../types/FieldDrawing';
import { ellipseRadii, moveFieldDrawing } from '../../utils/fieldDrawings';

interface Props {
    drawings: FieldDrawing[];
    mode: string;
    color: string;
    vertical: boolean;
    readOnly: boolean;
    erasing: boolean;
    onAdd?: (drawing: NewFieldDrawing) => void;
    onUpdate?: (drawing: FieldDrawing) => void;
    onRemove?: (id: string) => void;
}


type Point = { x: number; y: number };
type Interaction = { start: Point; drawing: FieldDrawing; moving: boolean };

export default function FieldDrawingLayer({ drawings, mode, color, vertical, readOnly, erasing, onAdd, onUpdate }: Props) {
    const svgRef = useRef<SVGSVGElement>(null);
    const interaction = useRef<Interaction | null>(null);
    const [preview, setPreview] = useState<FieldDrawing | null>(null);
    const [shortSide, setShortSide] = useState(0);
    const [editor, setEditor] = useState<{ id?: string; x: number; y: number; content: string; color: string } | null>(null);
    const editing = useRef(false);
    useEffect(() => {
        const svg = svgRef.current!;
        const observer = new ResizeObserver(() => {
            const r = svg.getBoundingClientRect();
            setShortSide(Math.min(r.width, r.height));
        });
        observer.observe(svg);
        return () => observer.disconnect();
    }, []);
    const drawingMode = ['line', 'circle', 'text'].includes(mode) && !readOnly;
    const visual = (p: Point) => vertical ? { x: 100 - p.y, y: p.x } : p;
    const stored = (p: Point) => vertical ? { x: p.y, y: 100 - p.x } : p;
    const position = (e: React.PointerEvent): Point => {
        const r = svgRef.current!.getBoundingClientRect();
        return { x: Math.max(0, Math.min(100, (e.clientX - r.x) / r.width * 100)), y: Math.max(0, Math.min(100, (e.clientY - r.y) / r.height * 100)) };
    };
    const startMove = (e: React.PointerEvent, drawing: FieldDrawing) => {
        if (readOnly || erasing || mode !== 'move') return;
        e.stopPropagation();
        if (e.button !== 0) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        interaction.current = { start: stored(position(e)), drawing, moving: true };
    };
    const finishText = () => {
        if (!editor || !editing.current) return;
        editing.current = false;
        const content = editor.content.trim();
        if (content) {
            const text = { type: 'text' as const, x: editor.x, y: editor.y, content, color: editor.color };
            if (editor.id) onUpdate?.({ ...text, id: editor.id });
            else onAdd?.(text);
        }
        setEditor(null);
    };
    const renderDrawing = (drawing: FieldDrawing, temporary = false) => {
        const interactive = !temporary && !readOnly && mode === 'move' && !erasing;
        const props = {
            'data-drawing-id': temporary ? undefined : drawing.id,
            'data-drawing-type': drawing.type,
            stroke: drawing.color,
            // Traço de 0,55 m (o lado curto do campo tem 68 m), como no design system.
            strokeWidth: Math.max(2, 0.55 * shortSide / 68),
            opacity: temporary ? 0.65 : 1,
            style: { pointerEvents: interactive ? 'auto' as const : 'none' as const, cursor: erasing ? 'pointer' : 'grab', touchAction: 'none' },
            onPointerDown: (e: React.PointerEvent) => startMove(e, drawing),
        };
        if (drawing.type === 'line') {
            const a = visual({ x: drawing.startX, y: drawing.startY }), b = visual({ x: drawing.endX, y: drawing.endY });
            return <g key={drawing.id}>
                {interactive && <line x1={`${a.x}%`} y1={`${a.y}%`} x2={`${b.x}%`} y2={`${b.y}%`} stroke="transparent" strokeWidth={16} style={props.style} onPointerDown={props.onPointerDown} />}
                <line {...props} x1={`${a.x}%`} y1={`${a.y}%`} x2={`${b.x}%`} y2={`${b.y}%`} strokeLinecap="round" />
            </g>;
        }
        const p = visual(drawing);
        // SVG porcentagens de raio usam a diagonal; pixels mantem o circulo redondo.
        // Elipse com fundo: a cor do desenho a 20%.
        if (drawing.type === 'circle') {
            const { along, across } = ellipseRadii(drawing);
            // Sem borda: so o fundo.
            return <ellipse key={drawing.id} {...props} stroke="none" cx={`${p.x}%`} cy={`${p.y}%`}
                rx={(vertical ? across : along) * shortSide / 100} ry={(vertical ? along : across) * shortSide / 100}
                fill={drawing.color} fillOpacity={0.2} />;
        }
        return <text key={drawing.id} {...props} x={`${p.x}%`} y={`${p.y}%`} fill={drawing.color} stroke="none" fontSize={Math.max(12, shortSide * 0.027)} fontWeight={800} fontFamily="Inter, system-ui, sans-serif" dominantBaseline="hanging"
            onDoubleClick={e => {
                if (readOnly || erasing || mode !== 'move') return;
                e.stopPropagation();
                editing.current = true;
                setEditor(drawing);
            }}
        >{drawing.content}</text>;
    };

    // A camada fica sempre ABAIXO das pecas dos jogadores (z-40 em TacticalField), inclusive ao
    // desenhar: as pecas nao interceptam o ponteiro fora do modo "mover", entao o traco comeca
    // normalmente por baixo delas. So o campo de texto fica por cima, enquanto se digita.
    return <>
    <div className="absolute inset-0 pointer-events-none z-30">
        <svg ref={svgRef} className="h-full w-full" style={{ pointerEvents: drawingMode ? 'auto' : 'none', touchAction: 'none', cursor: mode === 'text' ? 'text' : 'crosshair' }}
            onPointerDown={e => {
                if (!drawingMode || e.button !== 0 || editor) return;
                e.preventDefault();
                e.stopPropagation();
                const p = stored(position(e));
                if (mode === 'text') {
                    editing.current = true;
                    setEditor({ ...p, content: '', color });
                    return;
                }
                const drawing: FieldDrawing = mode === 'line'
                    ? { id: 'preview', type: 'line', startX: p.x, startY: p.y, endX: p.x, endY: p.y, color }
                    : { id: 'preview', type: 'circle', x: p.x, y: p.y, radius: 0, color };
                interaction.current = { start: p, drawing, moving: false };
                setPreview(drawing);
                e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e => {
                const active = interaction.current;
                if (!active) return;
                const p = stored(position(e));
                let next = active.drawing;
                if (active.moving) next = moveFieldDrawing(active.drawing, p.x - active.start.x, p.y - active.start.y);
                else if (next.type === 'line') next = { ...next, endX: p.x, endY: p.y };
                else if (next.type === 'circle') {
                    // Elipse dentro de uma caixa: o clique é um canto e o ponteiro o canto oposto.
                    // Com Shift a caixa vira um quadrado e a elipse, um círculo perfeito.
                    const r = e.currentTarget.getBoundingClientRect();
                    const a = visual(active.start), b = visual(p);
                    let dx = (b.x - a.x) / 100 * r.width, dy = (b.y - a.y) / 100 * r.height;
                    if (e.shiftKey) {
                        const side = Math.max(Math.abs(dx), Math.abs(dy));
                        dx = Math.sign(dx || 1) * side;
                        dy = Math.sign(dy || 1) * side;
                    }
                    const center = stored({ x: a.x + dx / 2 / r.width * 100, y: a.y + dy / 2 / r.height * 100 });
                    const short = Math.min(r.width, r.height);
                    const sx = Math.abs(dx) / 2 / short * 100, sy = Math.abs(dy) / 2 / short * 100;
                    // `radius` fica no sentido do comprimento do campo (na tela em pé, o vertical).
                    next = { ...next, x: center.x, y: center.y, radius: vertical ? sy : sx, radiusY: vertical ? sx : sy };
                }
                interaction.current = { ...active, drawing: next, ...(active.moving ? { start: p } : {}) };
                setPreview(next);
            }}
            onPointerUp={e => {
                const active = interaction.current;
                interaction.current = null;
                setPreview(null);
                if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
                if (!active) return;
                const d = active.drawing;
                if (active.moving) onUpdate?.(d);
                else if ((d.type === 'line' && Math.hypot(d.endX - d.startX, d.endY - d.startY) > 1) || (d.type === 'circle' && Math.max(d.radius, d.radiusY ?? 0) > 1)) onAdd?.(d);
            }}
            onPointerCancel={() => { interaction.current = null; setPreview(null); }}
        >
            {drawings.map(d => renderDrawing(preview?.id === d.id ? preview : d))}
            {preview?.id === 'preview' && renderDrawing(preview, true)}
        </svg>
    </div>
        {editor && (() => {
            const p = visual(editor);
            return <input autoFocus aria-label="Texto no campo" maxLength={200} value={editor.content}
                onChange={e => setEditor({ ...editor, content: e.target.value })}
                onBlur={finishText}
                onPointerDown={e => e.stopPropagation()}
                onKeyDown={e => {
                    e.stopPropagation();
                    if (e.key === 'Enter') { e.preventDefault(); finishText(); }
                    if (e.key === 'Escape') { editing.current = false; setEditor(null); }
                }}
                placeholder="Digite e pressione Enter"
                className="absolute z-50 w-56 max-w-[90%] rounded-sm border border-white/20 bg-[rgba(6,12,8,0.74)] px-2 py-1 font-field text-sm font-extrabold outline-none pointer-events-auto placeholder:text-white/50 focus:border-[#b8f03c]"
                style={{ left: `${Math.min(p.x, 60)}%`, top: `${Math.min(p.y, 90)}%`, color: editor.color }}
            />;
        })()}
    </>;
}
