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
    label: string; shortcut?: string; active?: boolean; disabled?: boolean; hint?: string; pressable?: boolean; onClick: () => void; children: React.ReactNode;
}> = ({ label, shortcut, active = false, disabled = false, hint, pressable = true, onClick, children }) => (
    <span className="z14-tip-host">
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-label={shortcut || hint ? `${label} (${shortcut ?? hint})` : label}
            aria-pressed={pressable ? active : undefined}
            className={`z-tool${active ? ' on' : ''}`}
        >
            {children}
        </button>
        <span role="tooltip" className="z-tip">
            {label}{(shortcut ?? hint) && <span className="z-kbd">{shortcut ?? hint}</span>}
        </span>
    </span>
);

/** Barra de ferramentas do desktop (z-tools): desenho, desfazer e a bola. */
export const FullAnalysisToolbar: React.FC<{
    activeTool: ToolType;
    onToolChange: (tool: ToolType) => void;
    showBall?: boolean;
    onToggleBall?: () => void;
    onUndo?: () => void;
    canUndo?: boolean;
}> = ({ activeTool, onToolChange, showBall = true, onToggleBall, onUndo, canUndo = false }) => (
    <div role="toolbar" aria-label="Ferramentas da análise" className="z-tools z-glass relative z-[1] w-max">
        {TOOLS.map(({ tool, label, key, Icon }) => (
            <ToolButton key={tool} label={label} shortcut={key} active={activeTool === tool} onClick={() => onToolChange(tool)}>
                <Icon className="h-[18px] w-[18px]" />
            </ToolButton>
        ))}
        <span className="sep" aria-hidden />
        <ToolButton label="Desfazer desenho" hint="Ctrl Z" pressable={false} disabled={!canUndo} onClick={() => onUndo?.()}>
            <Undo2 className="h-[18px] w-[18px]" />
        </ToolButton>
        <ToolButton label={showBall ? 'Ocultar bola' : 'Mostrar bola'} shortcut="B" pressable={false} onClick={() => onToggleBall?.()}>
            <SoccerBallIcon off={!showBall} className="h-[18px] w-[18px]" />
        </ToolButton>
    </div>
);

/** As cores da ferramenta de desenho ativa (z-colors), logo abaixo da barra. */
export const DrawingColorPill: React.FC<{
    tool: DrawingTool;
    value: string;
    onChange: (tool: DrawingTool, color: string) => void;
}> = ({ tool, value, onChange }) => (
    <div role="group" aria-label={`Cor ${TOOL_NAMES[tool]}`} className="z-colors z-glass w-max">
        <span>Cor</span>
        {DRAWING_COLORS.map(color => {
            const selected = value.toLowerCase() === color.value;
            return (
                <button
                    key={color.value}
                    type="button"
                    aria-label={color.name}
                    title={color.name}
                    aria-pressed={selected}
                    onClick={() => onChange(tool, color.value)}
                    className="z-swatch"
                    style={{ backgroundColor: color.value }}
                />
            );
        })}
    </div>
);
