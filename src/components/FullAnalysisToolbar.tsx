import React from 'react';
import {
    MousePointer2,
    MoveRight,
    Minus,
    Square,
    Eraser,
    Type,
    Circle,
    Undo2,
} from 'lucide-react';
import { SoccerBallIcon } from './icons/SoccerBall';
import { type ToolType } from './Toolbar';
import { DRAWING_COLORS, type DrawingTool } from '../types/FieldDrawing';

const TOOLS: { tool: ToolType; label: string; key: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { tool: 'select', label: 'Mover jogadores', key: 'V', Icon: MousePointer2 },
    { tool: 'arrow', label: 'Seta', key: 'A', Icon: MoveRight },
    { tool: 'line', label: 'Linha reta', key: 'L', Icon: Minus },
    { tool: 'rectangle', label: 'Retângulo', key: 'R', Icon: Square },
    { tool: 'circle', label: 'Círculo', key: 'O', Icon: Circle },
    { tool: 'text', label: 'Texto no campo', key: 'T', Icon: Type },
    { tool: 'eraser', label: 'Apagar desenho ou texto', key: 'E', Icon: Eraser },
];

const TOOL_NAMES: Record<DrawingTool, string> = {
    arrow: 'da seta', line: 'da linha', rectangle: 'do retângulo', circle: 'do círculo', text: 'do texto',
};

const ToolButton: React.FC<{
    label: string; shortcut?: string; active?: boolean; disabled?: boolean; hint?: string; onClick: () => void; children: React.ReactNode;
}> = ({ label, shortcut, active = false, disabled = false, hint, onClick, children }) => (
    <div className="group relative shrink-0">
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={shortcut || hint ? `${label} (${shortcut ?? hint})` : label}
            aria-pressed={active}
            className={`relative grid h-8 w-8 place-items-center rounded-md transition-colors xl:h-[34px] xl:w-[34px] ${active
                ? 'bg-brand-primary text-nav-dark'
                : disabled ? 'cursor-default text-content-muted opacity-35'
                : 'text-content-muted hover:bg-surface-hover hover:text-content-primary'}`}
        >
            {children}
            {shortcut && (
                <span aria-hidden className={`absolute bottom-0 right-0.5 font-sans text-[8px] font-bold leading-none ${active ? 'text-nav-dark/70' : 'text-content-muted'}`}>
                    {shortcut}
                </span>
            )}
        </button>
        <span role="tooltip" className="pointer-events-none absolute left-1/2 top-[calc(100%+8px)] z-50 -translate-x-1/2 whitespace-nowrap rounded-md bg-content-primary px-[9px] py-[5px] text-xs font-medium text-surface-base opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            {label}{(shortcut ?? hint) && <span className="ml-1.5 opacity-60">{shortcut ?? hint}</span>}
        </span>
    </div>
);

const Divider = () => <div className="mx-1 h-5 w-px shrink-0 bg-line" />;

/** Pílula com as ferramentas de desenho e a bola. */
export const FullAnalysisToolbar: React.FC<{
    activeTool: ToolType;
    onToolChange: (tool: ToolType) => void;
    showBall?: boolean;
    onToggleBall?: () => void;
    onUndo?: () => void;
    canUndo?: boolean;
}> = ({ activeTool, onToolChange, showBall = true, onToggleBall, onUndo, canUndo = false }) => (
    <div role="toolbar" aria-label="Ferramentas da análise" className="flex w-max items-center gap-0.5 rounded-control bg-surface-overlay p-[3px]">
        {TOOLS.map(({ tool, label, key, Icon }) => (
            <ToolButton key={tool} label={label} shortcut={key} active={activeTool === tool} onClick={() => onToolChange(tool)}>
                <Icon className="h-[18px] w-[18px]" />
            </ToolButton>
        ))}
        <Divider />
        <ToolButton label="Desfazer desenho" hint="Ctrl Z" disabled={!canUndo} onClick={() => onUndo?.()}>
            <Undo2 className="h-[18px] w-[18px]" />
        </ToolButton>
        <ToolButton label={showBall ? 'Ocultar bola' : 'Mostrar bola'} shortcut="B" active={!showBall} onClick={() => onToggleBall?.()}>
            <SoccerBallIcon off={!showBall} className="h-[18px] w-[18px]" />
        </ToolButton>
    </div>
);

/** Segunda fileira da barra: as cores da ferramenta de desenho ativa. */
export const DrawingColorPill: React.FC<{
    tool: DrawingTool;
    value: string;
    onChange: (tool: DrawingTool, color: string) => void;
}> = ({ tool, value, onChange }) => (
    <div role="group" aria-label={`Cor ${TOOL_NAMES[tool]}`} className="flex h-[38px] w-max items-center gap-1.5 rounded-control bg-surface-overlay px-2.5 xl:h-10 xl:gap-2 xl:px-3">
        <span className="pr-0.5 text-[11px] text-content-muted">Cor</span>
        {DRAWING_COLORS.map(color => {
            const selected = value.toUpperCase() === color.value;
            return (
                <button
                    key={color.value}
                    type="button"
                    aria-label={color.name}
                    title={color.name}
                    aria-pressed={selected}
                    onClick={() => onChange(tool, color.value)}
                    className="h-[18px] w-[18px] shrink-0 rounded-[4px] transition-transform hover:scale-110"
                    style={{
                        backgroundColor: color.value,
                        boxShadow: selected ? 'inset 0 0 0 1px rgba(255,255,255,.18), 0 0 0 2px rgb(var(--c-bg-subtle)), 0 0 0 3.5px rgb(var(--c-text))' : 'inset 0 0 0 1px rgba(255,255,255,.18)',
                    }}
                />
            );
        })}
    </div>
);