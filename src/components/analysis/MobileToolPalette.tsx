import React from 'react';
import { ChevronLeft, Circle, Eraser, Minus, MousePointer2, MoveRight, Square, Type, Undo2 } from 'lucide-react';
import { SoccerBallIcon } from '../icons/SoccerBall';
import { type ToolType } from '../Toolbar';
import { DRAWING_COLORS, type DrawingColors, type DrawingTool } from '../../types/FieldDrawing';

const TOOLS: { tool: ToolType; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { tool: 'select', label: 'Mover', Icon: MousePointer2 },
    { tool: 'arrow', label: 'Seta', Icon: MoveRight },
    { tool: 'line', label: 'Linha', Icon: Minus },
    { tool: 'rectangle', label: 'Área', Icon: Square },
    { tool: 'circle', label: 'Círculo', Icon: Circle },
    { tool: 'text', label: 'Texto', Icon: Type },
    { tool: 'eraser', label: 'Borracha', Icon: Eraser },
];

const isDrawing = (tool: ToolType, colors: DrawingColors): tool is DrawingTool => tool in colors;

/**
 * Paleta do celular, presa embaixo do campo. As cores da ferramenta de desenho ficam dentro dela:
 * ao tocar numa ferramenta de desenho as outras se recolhem e as cinco cores entram no lugar.
 * Escolher a cor fecha na hora; tocar no campo (o pai fecha com `open=false`) ou em "‹" também.
 * Mover, Borracha e Bola nunca abrem as cores. É a z-palette do design system, implementada em
 * design-system/editor.css (.z14-palette*): a ferramenta ativa fica em vidro claro com um ponto embaixo.
 */
const MobileToolPalette: React.FC<{
    activeTool: ToolType;
    onToolChange: (tool: ToolType) => void;
    colors: DrawingColors;
    onColorChange: (tool: DrawingTool, color: string) => void;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    showBall: boolean;
    onToggleBall: () => void;
    onUndo?: () => void;
    canUndo?: boolean;
}> = ({ activeTool, onToolChange, colors, onColorChange, open, onOpenChange, showBall, onToggleBall, onUndo, canUndo = false }) => {
    const drawing = isDrawing(activeTool, colors);
    const expanded = open && drawing;

    const pick = (tool: ToolType) => {
        if (tool === activeTool) { onOpenChange(isDrawing(tool, colors) ? !expanded : false); return; }
        onToolChange(tool);
        onOpenChange(isDrawing(tool, colors));
    };

    return (
        <div role="toolbar" aria-label="Ferramentas da análise" className={'z-glass z14-palette' + (expanded ? ' is-open' : '')}>
            <button type="button" aria-label="Fechar cores" tabIndex={expanded ? 0 : -1} aria-hidden={!expanded} onClick={() => onOpenChange(false)} className={'z14-palette-btn' + (expanded ? '' : ' is-gone')}>
                <ChevronLeft className="h-[19px] w-[19px]" />
            </button>

            {TOOLS.map(({ tool, label, Icon }) => {
                const active = activeTool === tool;
                const gone = expanded && !active;
                return (
                    <button
                        key={tool}
                        type="button"
                        aria-label={label}
                        aria-pressed={active}
                        aria-hidden={gone}
                        tabIndex={gone ? -1 : 0}
                        onClick={() => pick(tool)}
                        className={'z14-palette-btn' + (active ? ' is-active' : '') + (gone ? ' is-gone' : '')}
                    >
                        <Icon className="h-[19px] w-[19px]" />
                        {/* Ponto embaixo: lima, ou a cor escolhida nas ferramentas de desenho. */}
                        {active && !expanded && <i aria-hidden className="z14-palette-dot" style={isDrawing(tool, colors) ? { background: colors[tool] } : undefined} />}
                    </button>
                );
            })}

            <button type="button" aria-label={showBall ? 'Ocultar bola' : 'Mostrar bola'} aria-pressed={!showBall} aria-hidden={expanded} tabIndex={expanded ? -1 : 0} onClick={onToggleBall} className={'z14-palette-btn' + (!showBall ? ' is-off' : '') + (expanded ? ' is-gone' : '')}>
                <SoccerBallIcon off={!showBall} className="h-[19px] w-[19px]" />
            </button>

            <div className="z14-palette-swatches" role="radiogroup" aria-label="Cor do desenho" aria-hidden={!expanded}>
                {DRAWING_COLORS.map((color, i) => {
                    const selected = drawing && colors[activeTool].toUpperCase() === color.value.toUpperCase();
                    return (
                        <button
                            key={color.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={color.name}
                            tabIndex={expanded ? 0 : -1}
                            onClick={() => { if (drawing) onColorChange(activeTool, color.value); onOpenChange(false); }}
                            className={'z14-palette-sw' + (selected ? ' is-on' : '')}
                            style={{ '--i': i } as React.CSSProperties}
                        >
                            <span style={{ background: color.value }} />
                        </button>
                    );
                })}
            </div>

            <span aria-hidden className="z14-palette-sep" />
            <button type="button" aria-label="Desfazer desenho" disabled={!canUndo} onClick={() => onUndo?.()} className="z14-palette-btn">
                <Undo2 className="h-[19px] w-[19px]" />
            </button>
        </div>
    );
};

export default MobileToolPalette;
