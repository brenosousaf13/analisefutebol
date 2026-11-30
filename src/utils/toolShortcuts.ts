import type { ToolType } from '../components/Toolbar';
import type { DrawingColors, DrawingTool } from '../types/FieldDrawing';

/** Tecla de cada ferramenta da barra do campo (a bola usa B). */
export const TOOL_SHORTCUTS: Record<string, ToolType> = {
    v: 'select', a: 'arrow', l: 'line', r: 'rectangle', o: 'circle', t: 'text', e: 'eraser',
};

export const isDrawingTool = (tool: ToolType, colors: DrawingColors): tool is DrawingTool => tool in colors;

/** Digitando em um campo de texto ou com janela/menu aberto, os atalhos não valem. */
export function isTypingOrDialogOpen(event: KeyboardEvent): boolean {
    const target = event.target as HTMLElement | null;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return true;
    return !!document.querySelector('[aria-modal="true"], [role="dialog"], [role="menu"]');
}

/** Atalhos de uma tecla só (V, A, L...): não valem com Ctrl/Alt/Cmd. */
export function shouldIgnoreShortcut(event: KeyboardEvent): boolean {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return true;
    return isTypingOrDialogOpen(event);
}

/** Ctrl+Z (ou Cmd+Z) sem Shift. */
export const isUndoShortcut = (event: KeyboardEvent) =>
    (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'z';