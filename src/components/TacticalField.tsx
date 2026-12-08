import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import type { Player } from '../types/Player';
import type { Arrow } from '../types/Arrow';
import type { Rectangle } from '../types/Rectangle';
import { getPlayerSize } from '../utils/playerCoordinates';
import { fieldDisplayName } from '../utils/playerName';
import FieldDrawingLayer from './analysis/FieldDrawingLayer';
import { SoccerBall } from './icons/SoccerBall';
import { findErased, hasErased } from '../utils/eraserHit';
import { linksForPlayer, shiftSegment, type DrawingLink } from '../utils/playerLinks';
import type { FieldDrawing, NewFieldDrawing } from '../types/FieldDrawing';

/** Setas e linhas vinculadas ao jogador que esta sendo arrastado (`key` = id do desenho). */
type DragLinks = { arrows: DrawingLink[]; drawings: DrawingLink[] };
import './TacticalField.css';

interface TacticalFieldProps {
    players: Player[];
    onPlayerMove: (id: number, pos: { x: number, y: number }) => void;
    onPlayerClick?: (player: Player) => void;
    onPlayerDoubleClick?: (player: Player) => void;
    /** Toque/clique simples na peca, sem arrastar (celular: abre a barra do jogador). */
    onPlayerTap?: (player: Player) => void;
    /** Botao direito (ou toque longo) sobre a peca: abre o menu de acoes do jogador. */
    onPlayerContextMenu?: (player: Player, clientX: number, clientY: number) => void;
    selectedPlayerId?: number | null;
    /**
     * Usado apenas para saber quais jogadores sao clicaveis (tem anotacao).
     * Nao desenha mais nenhum indicador sobre o marcador.
     */
    playerNotes?: { [key: number]: string };
    mode?: 'move' | 'draw' | 'rectangle' | 'line' | 'circle' | 'text';
    drawings?: FieldDrawing[];
    onAddDrawing?: (drawing: NewFieldDrawing) => void;
    onUpdateDrawing?: (drawing: FieldDrawing) => void;
    onRemoveDrawing?: (id: string) => void;
    drawingColor?: string;
    arrows?: Arrow[];
    onAddArrow?: (arrow: Omit<Arrow, 'id'>) => void;
    onRemoveArrow?: (id: string) => void;
    onMoveArrow?: (id: string, deltaX: number, deltaY: number) => void;
    /** Move so uma ponta da seta (vinculada a um jogador, com a outra presa a outro). Sem isso, a seta toda anda. */
    onShiftArrow?: (id: string, part: 'start' | 'end', deltaX: number, deltaY: number) => void;
    // Rectangle support
    rectangles?: Rectangle[];
    onAddRectangle?: (rect: Omit<Rectangle, 'id'>) => void;
    onRemoveRectangle?: (id: string) => void;
    onMoveRectangle?: (id: string, deltaX: number, deltaY: number) => void;
    // Eraser mode
    isEraserMode?: boolean;
    rectangleColor?: string;
    // Player color
    playerColor?: string;

    // Export modes
    compact?: boolean;

    showLabels?: boolean;
    /**
     * Visibilidade da bola. Separada de `showLabels` — antes um unico toggle
     * escondia nome e bola juntos. Default `true` para nao mudar quem nao passa.
     */
    showBall?: boolean;
    readOnly?: boolean;
    orientation?: 'vertical' | 'horizontal';
    playerScale?: number;

    // Ball
    ballPosition?: { x: number, y: number };
    onBallMove?: (pos: { x: number, y: number }) => void;
    ballScale?: number;
    tabsSlot?: React.ReactNode;
    onFieldBoundsChange?: (bounds: { left: number; width: number }) => void;
}

// Marcações do campo. Posições em % do gramado (as mesmas de sempre, porque
// os jogadores usam coordenadas percentuais); arcos e escanteios usam
// cqw/cqh/cqmin — o campo é um "container" — para continuarem redondos.
const FieldLines: React.FC<{ orientation: 'vertical' | 'horizontal' }> = ({ orientation }) => {
    const isVertical = orientation === 'vertical';
    // Eixo do comprimento (gol a gol) e da largura, em unidades de container.
    const len = isVertical ? 'cqh' : 'cqw';
    const wid = isVertical ? 'cqw' : 'cqh';
    // Raio do círculo central (22% da largura do campo, como antes).
    const r = `11${wid}`;
    // Marca do pênalti: 11 m de 16,5 m da grande área (16% do comprimento).
    const spot = 3 + 16 * (11 / 16.5);
    const ends = isVertical ? (['top', 'bottom'] as const) : (['left', 'right'] as const);
    const cross = isVertical ? 'left' : 'top';
    const corner = '2.4cqmin';

    return (
        <div className="absolute inset-0 pointer-events-none">
            {/* Linhas laterais e de fundo */}
            <div className="z14-line rounded-[1px]" style={{ inset: '3%' }} />

            {/* Linha do meio */}
            <div className="z14-line-fill" style={isVertical
                ? { left: '3%', right: '3%', top: '50%', height: 2, transform: 'translateY(-50%)' }
                : { top: '3%', bottom: '3%', left: '50%', width: 2, transform: 'translateX(-50%)' }} />

            {/* Círculo central — aspect-ratio 1 mantém redondo em qualquer altura */}
            <div className="z14-line rounded-full left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                style={isVertical ? { width: '22%', aspectRatio: '1 / 1' } : { height: '22%', aspectRatio: '1 / 1' }} />
            <div className="z14-line-fill left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full" />

            {/* Escanteios */}
            {(['top', 'bottom'] as const).flatMap(v => (['left', 'right'] as const).map(h => (
                <div key={v + h} className="z14-clip" style={{ [v]: '3%', [h]: '3%', width: corner, height: corner }}>
                    <div className="z14-line rounded-full" style={{ [v]: `calc(${corner} * -1)`, [h]: `calc(${corner} * -1)`, width: `calc(${corner} * 2)`, height: `calc(${corner} * 2)` }} />
                </div>
            )))}

            {ends.map(end => {
                const open = { [`border${end[0].toUpperCase()}${end.slice(1)}Width`]: 0 };
                const centered = isVertical
                    ? { left: '50%', transform: 'translateX(-50%)' }
                    : { top: '50%', transform: 'translateY(-50%)' };
                return (
                    <React.Fragment key={end}>
                        {/* Grande área */}
                        <div className="z14-line" style={{ ...open, ...centered, [end]: '3%', [isVertical ? 'width' : 'height']: '58%', [isVertical ? 'height' : 'width']: '16%' }} />
                        {/* Pequena área */}
                        <div className="z14-line" style={{ ...open, ...centered, [end]: '3%', [isVertical ? 'width' : 'height']: '28%', [isVertical ? 'height' : 'width']: '6%' }} />
                        {/* Marca do pênalti */}
                        <div className="z14-line-fill h-1.5 w-1.5 rounded-full" style={{ [end]: `${spot}%`, [cross]: '50%', transform: isVertical ? `translate(-50%, ${end === 'top' ? '-50%' : '50%'})` : `translate(${end === 'left' ? '-50%' : '50%'}, -50%)` }} />
                        {/* Meia-lua: só a parte do círculo que fica fora da grande área */}
                        <div className="z14-clip" style={{ [end]: '19%', [isVertical ? 'left' : 'top']: 0, [isVertical ? 'right' : 'bottom']: 0, [isVertical ? 'height' : 'width']: '10%' }}>
                            <div className="z14-line rounded-full" style={{
                                [end]: `calc(${spot - 19}${len} - ${r})`,
                                [cross]: `calc(50${isVertical ? 'cqw' : 'cqh'} - ${r})`,
                                width: `calc(${r} * 2)`, height: `calc(${r} * 2)`,
                            }} />
                        </div>
                        {/* Gol com rede, por fora da linha de fundo */}
                        <div className="z14-goal" style={{ ...centered, [end]: `calc(3% - 1.9${len})`, [isVertical ? 'width' : 'height']: '10.8%', [isVertical ? 'height' : 'width']: `calc(1.9${len} + 1px)`, [`border${end[0].toUpperCase()}${end.slice(1)}Width`]: 2, [`border${(end === 'left' ? 'right' : end === 'right' ? 'left' : end === 'top' ? 'bottom' : 'top').replace(/^./, s => s.toUpperCase())}Width`]: 0 }} />
                    </React.Fragment>
                );
            })}
        </div>
    );
};

const TacticalField: React.FC<TacticalFieldProps> = ({
    players,
    onPlayerMove,
    onPlayerClick: _onPlayerClick,
    onPlayerDoubleClick,
    onPlayerTap,
    onPlayerContextMenu,
    selectedPlayerId,
    playerNotes = {},
    mode = 'move',
    drawings = [], onAddDrawing, onUpdateDrawing, onRemoveDrawing, drawingColor = '#FFFFFF',
    arrows = [],
    onAddArrow,
    onRemoveArrow,
    onMoveArrow,
    onShiftArrow,
    rectangles = [],
    onAddRectangle,
    onRemoveRectangle,
    onMoveRectangle,
    isEraserMode = false,
    rectangleColor = 'rgba(255, 200, 50, 0.3)',
    playerColor = '#EAB308', // Default yellow
    compact = false,
    showLabels = true,
    showBall = true,
    readOnly = false,
    orientation = 'vertical',
    playerScale = 1,
    ballPosition,
    onBallMove,
    ballScale = 1,
    tabsSlot,
    onFieldBoundsChange,
}) => {
    const markerPrefix = useId().replace(/:/g, '');
    const containerRef = useRef<HTMLDivElement>(null);
    const [draggingPlayer, setDraggingPlayer] = useState<Player | null>(null);
    const [draggingBall, setDraggingBall] = useState(false);
    const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
    const [tempPosition, setTempPosition] = useState<{ x: number; y: number } | null>(null);
    const [tempBallPosition, setTempBallPosition] = useState<{ x: number; y: number } | null>(null);
    // Setas e linhas que comecam sobre o jogador arrastado: andam junto com ele.
    const [dragLinks, setDragLinks] = useState<DragLinks | null>(null);

    // Arrow Drawing State
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentArrow, setCurrentArrow] = useState<Partial<Arrow> | null>(null);

    // Rectangle Drawing State
    const [isDrawingRect, setIsDrawingRect] = useState(false);
    const [currentRect, setCurrentRect] = useState<Partial<Rectangle> | null>(null);

    // Element Dragging State (for arrows and rectangles in move mode)
    const [draggingElement, setDraggingElement] = useState<{ type: 'arrow' | 'rectangle'; id: string; startX: number; startY: number } | null>(null);

    // On vertical orientation the field is portrait (goals top/bottom).
    // Stored coords: x = depth along field length, y = width position.
    // 90° CW rotation: left = 100-stored_y, top = stored_x.
    // "URL to the left" (CCW phone tilt) maps portrait back to desktop exactly.
    const isVertical = orientation === 'vertical';
    const orientPos = (pos: { x: number; y: number }) =>
        isVertical ? { x: 100 - pos.y, y: pos.x } : pos;
    // Inverse of orientPos (visual → stored): stored_x = visual_y, stored_y = 100 - visual_x
    const storePos = (pos: { x: number; y: number }) =>
        isVertical ? { x: pos.y, y: 100 - pos.x } : pos;
    // Delta version for element dragging (no offset)
    const storeDelta = (d: { x: number; y: number }) =>
        isVertical ? { x: d.y, y: -d.x } : d;

    // Get field position as percentage - CORRECT: X uses width, Y uses height
    const getFieldPosition = useCallback((clientX: number, clientY: number) => {
        if (!containerRef.current) return null;
        const rect = containerRef.current.getBoundingClientRect();

        // CRITICAL: Each axis uses its OWN dimension
        const x = ((clientX - rect.left) / rect.width) * 100;
        const y = ((clientY - rect.top) / rect.height) * 100;

        return { x, y };
    }, []);

    // Extract coordinates from mouse or touch event
    const getEventCoords = (e: MouseEvent | TouchEvent | React.MouseEvent | React.TouchEvent) => {
        if ('touches' in e && e.touches.length > 0) {
            return { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY };
        }
        if ('changedTouches' in e && e.changedTouches.length > 0) {
            return { clientX: e.changedTouches[0].clientX, clientY: e.changedTouches[0].clientY };
        }
        if ('clientX' in e) {
            return { clientX: e.clientX, clientY: e.clientY };
        }
        return null;
    };

    // Toque longo (tablet): abre o menu do jogador se o dedo nao se mexer.
    const longPressRef = useRef<{ timer: number; x: number; y: number } | null>(null);
    const cancelLongPress = () => {
        if (longPressRef.current) window.clearTimeout(longPressRef.current.timer);
        longPressRef.current = null;
    };
    useEffect(() => cancelLongPress, []);

    // Descobre quais setas e linhas tem uma ponta (inicio ou fim) sobre `player` (raio de ~0,7x o
    // tamanho da peca, em pixels, no mesmo referencial visual do campo). Cada ponta pertence ao
    // jogador mais proximo.
    const findPlayerLinks = (player: Player): DragLinks => {
        const box = containerRef.current?.getBoundingClientRect();
        if (!box) return { arrows: [], drawings: [] };
        const toPx = (p: { x: number; y: number }) => {
            const v = orientPos(p);
            return { x: v.x / 100 * box.width, y: v.y / 100 * box.height };
        };
        const size = compact ? 24 : getPlayerSize(dimensions.width || 500) * (playerScale || 1);
        const segment = (key: string, s: { startX: number; startY: number; endX: number; endY: number }) =>
            ({ key, start: toPx({ x: s.startX, y: s.startY }), end: toPx({ x: s.endX, y: s.endY }) });
        const linked = linksForPlayer(
            String(player.id),
            players.map(p => ({ key: String(p.id), ...toPx(p.position) })),
            [
                ...arrows.map(a => segment(`arrow:${a.id}`, a)),
                ...drawings.flatMap(d => d.type === 'line' ? [segment(`line:${d.id}`, d)] : []),
            ],
            size * 0.7,
        );
        return {
            arrows: linked.filter(l => l.key.startsWith('arrow:')).map(l => ({ key: l.key.slice(6), part: l.part })),
            drawings: linked.filter(l => l.key.startsWith('line:')).map(l => ({ key: l.key.slice(5), part: l.part })),
        };
    };

    // === PLAYER DRAGGING ===
    // Onde o dedo/mouse desceu: com `onPlayerTap`, soltar a menos de 6 px dali e um toque, nao um arrasto.
    const pressStartRef = useRef<{ x: number; y: number } | null>(null);
    const handlePlayerMouseDown = (e: React.MouseEvent | React.TouchEvent, player: Player) => {
        if (mode !== 'move' || isEraserMode) return;
        if ('button' in e && e.button !== 0) return;

        const coords = getEventCoords(e);
        if (!coords) return;

        if ('touches' in e && onPlayerContextMenu) {
            cancelLongPress();
            const { clientX, clientY } = coords;
            longPressRef.current = {
                x: clientX, y: clientY,
                timer: window.setTimeout(() => {
                    longPressRef.current = null;
                    setDraggingPlayer(null);
                    setDragOffset(null);
                    setTempPosition(null);
                    setDragLinks(null);
                    onPlayerContextMenu(player, clientX, clientY);
                }, 550),
            };
        }

        const mousePos = getFieldPosition(coords.clientX, coords.clientY);
        if (!mousePos) return;

        e.preventDefault();
        e.stopPropagation();

        // Calculate offset in visual coords (player.position is stored → transform first)
        const visPos = orientPos(player.position);
        setDragOffset({
            x: visPos.x - mousePos.x,
            y: visPos.y - mousePos.y
        });
        setDragLinks(findPlayerLinks(player));
        pressStartRef.current = { x: coords.clientX, y: coords.clientY };
        setDraggingPlayer(player);
    };

    // Global listeners for player dragging
    useEffect(() => {
        if (!draggingPlayer || !dragOffset) return;

        const handleMove = (e: MouseEvent | TouchEvent) => {
            e.preventDefault();
            const coords = getEventCoords(e);
            if (!coords) return;

            const press = longPressRef.current;
            if (press) {
                if (Math.hypot(coords.clientX - press.x, coords.clientY - press.y) < 8) return;
                window.clearTimeout(press.timer);
                longPressRef.current = null;
            }

            const pos = getFieldPosition(coords.clientX, coords.clientY);
            if (pos) {
                // Apply offset to get original center position relative to new mouse pos
                const newX = pos.x + dragOffset.x;
                const newY = pos.y + dragOffset.y;

                // Clamp within 3-97% to keep player visible
                setTempPosition({
                    x: Math.max(3, Math.min(97, newX)),
                    y: Math.max(3, Math.min(97, newY))
                });
            }
        };

        const handleEnd = (e: MouseEvent | TouchEvent) => {
            if (longPressRef.current) {
                window.clearTimeout(longPressRef.current.timer);
                longPressRef.current = null;
            }
            const coords = getEventCoords(e);
            const start = pressStartRef.current;
            pressStartRef.current = null;
            if (onPlayerTap && draggingPlayer && start && (!coords || Math.hypot(coords.clientX - start.x, coords.clientY - start.y) < 6)) {
                onPlayerTap(draggingPlayer);
            } else if (coords && draggingPlayer) {
                const pos = getFieldPosition(coords.clientX, coords.clientY);
                if (pos) {
                    const newX = pos.x + dragOffset.x;
                    const newY = pos.y + dragOffset.y;

                    const finalX = Math.max(3, Math.min(97, newX));
                    const finalY = Math.max(3, Math.min(97, newY));

                    // Compare against visual position; convert back to stored coords
                    const origVis = orientPos(draggingPlayer.position);
                    if (Math.abs(finalX - origVis.x) > 0.01 || Math.abs(finalY - origVis.y) > 0.01) {
                        onPlayerMove(draggingPlayer.id, storePos({ x: finalX, y: finalY }));
                        // Setas e linhas com uma ponta sobre o jogador vao junto (mesmo deslocamento).
                        if (dragLinks) {
                            const d = storeDelta({ x: finalX - origVis.x, y: finalY - origVis.y });
                            dragLinks.arrows.forEach(({ key, part }) => {
                                if (part !== 'both' && onShiftArrow) onShiftArrow(key, part, d.x, d.y);
                                else onMoveArrow?.(key, d.x, d.y);
                            });
                            dragLinks.drawings.forEach(({ key, part }) => {
                                const drawing = drawings.find(item => item.id === key);
                                if (drawing?.type === 'line') onUpdateDrawing?.(shiftSegment(drawing, part, d.x, d.y));
                            });
                        }
                    }
                }
            }

            setDraggingPlayer(null);
            setDragOffset(null);
            setTempPosition(null);
            setDragLinks(null);
        };

        document.addEventListener('mousemove', handleMove);
        document.addEventListener('mouseup', handleEnd);
        document.addEventListener('touchmove', handleMove, { passive: false });
        document.addEventListener('touchend', handleEnd);
        document.addEventListener('touchcancel', handleEnd);

        return () => {
            document.removeEventListener('mousemove', handleMove);
            document.removeEventListener('mouseup', handleEnd);
            document.removeEventListener('touchmove', handleMove);
            document.removeEventListener('touchend', handleEnd);
            document.removeEventListener('touchcancel', handleEnd);
        };
    }, [draggingPlayer, dragOffset, dragLinks, drawings, onMoveArrow, onShiftArrow, onUpdateDrawing, onPlayerMove, onPlayerTap, getFieldPosition]);

    // === BALL DRAGGING ===
    const handleBallMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
        if (readOnly || isEraserMode || mode !== 'move' || !onBallMove) return;

        e.preventDefault();
        e.stopPropagation();
        setDraggingBall(true);
    };

    useEffect(() => {
        if (!draggingBall) return;

        const handleMove = (e: MouseEvent | TouchEvent) => {
            e.preventDefault();
            const coords = getEventCoords(e);
            if (!coords) return;

            const pos = getFieldPosition(coords.clientX, coords.clientY);
            if (pos) {
                setTempBallPosition({
                    x: Math.max(1, Math.min(99, pos.x)),
                    y: Math.max(1, Math.min(99, pos.y))
                });
            }
        };

        const handleEnd = (e: MouseEvent | TouchEvent) => {
            const coords = getEventCoords(e);
            if (coords && onBallMove) {
                const pos = getFieldPosition(coords.clientX, coords.clientY);
                if (pos) {
                    onBallMove(storePos({
                        x: Math.max(1, Math.min(99, pos.x)),
                        y: Math.max(1, Math.min(99, pos.y))
                    }));
                }
            }
            setDraggingBall(false);
            setTempBallPosition(null);
        };

        document.addEventListener('mousemove', handleMove);
        document.addEventListener('mouseup', handleEnd);
        document.addEventListener('touchmove', handleMove, { passive: false });
        document.addEventListener('touchend', handleEnd);
        document.addEventListener('touchcancel', handleEnd);

        return () => {
            document.removeEventListener('mousemove', handleMove);
            document.removeEventListener('mouseup', handleEnd);
            document.removeEventListener('touchmove', handleMove);
            document.removeEventListener('touchend', handleEnd);
            document.removeEventListener('touchcancel', handleEnd);
        };
    }, [draggingBall, onBallMove, getFieldPosition]);

    // === ARROW DRAWING ===
    const handleDrawStart = useCallback((clientX: number, clientY: number) => {
        if (mode !== 'draw') return;

        const pos = getFieldPosition(clientX, clientY);
        if (pos) {
            setIsDrawing(true);
            setCurrentArrow({ startX: pos.x, startY: pos.y, endX: pos.x, endY: pos.y });
        }
    }, [mode, getFieldPosition]);

    const handleDrawMove = useCallback((clientX: number, clientY: number) => {
        if (!isDrawing || !currentArrow) return;

        const pos = getFieldPosition(clientX, clientY);
        if (pos) {
            setCurrentArrow(prev => prev ? { ...prev, endX: pos.x, endY: pos.y } : null);
        }
    }, [isDrawing, currentArrow, getFieldPosition]);

    const handleDrawEnd = useCallback(() => {
        if (!isDrawing || !currentArrow) {
            setIsDrawing(false);
            setCurrentArrow(null);
            return;
        }

        const dx = Math.abs((currentArrow.endX ?? 0) - (currentArrow.startX ?? 0));
        const dy = Math.abs((currentArrow.endY ?? 0) - (currentArrow.startY ?? 0));

        if ((dx > 2 || dy > 2) && onAddArrow) {
            const s = storePos({ x: currentArrow.startX!, y: currentArrow.startY! });
            const e2 = storePos({ x: currentArrow.endX!, y: currentArrow.endY! });
            onAddArrow({ startX: s.x, startY: s.y, endX: e2.x, endY: e2.y, color: drawingColor });
        }

        setIsDrawing(false);
        setCurrentArrow(null);
    }, [isDrawing, currentArrow, onAddArrow, drawingColor]);

    // === RECTANGLE DRAWING ===
    const handleRectStart = useCallback((clientX: number, clientY: number) => {
        if (mode !== 'rectangle') return;

        const pos = getFieldPosition(clientX, clientY);
        if (pos) {
            setIsDrawingRect(true);
            setCurrentRect({ startX: pos.x, startY: pos.y, endX: pos.x, endY: pos.y });
        }
    }, [mode, getFieldPosition]);

    const handleRectMove = useCallback((clientX: number, clientY: number) => {
        if (!isDrawingRect || !currentRect) return;

        const pos = getFieldPosition(clientX, clientY);
        if (pos) {
            setCurrentRect(prev => prev ? { ...prev, endX: pos.x, endY: pos.y } : null);
        }
    }, [isDrawingRect, currentRect, getFieldPosition]);

    const handleRectEnd = useCallback(() => {
        if (!isDrawingRect || !currentRect) {
            setIsDrawingRect(false);
            setCurrentRect(null);
            return;
        }

        const width = Math.abs((currentRect.endX ?? 0) - (currentRect.startX ?? 0));
        const height = Math.abs((currentRect.endY ?? 0) - (currentRect.startY ?? 0));

        // Only create rectangle if it has sufficient size
        if ((width > 3 || height > 3) && onAddRectangle) {
            // currentRect coords are visual → convert to stored
            const s = storePos({ x: Math.min(currentRect.startX!, currentRect.endX!), y: Math.min(currentRect.startY!, currentRect.endY!) });
            const e2 = storePos({ x: Math.max(currentRect.startX!, currentRect.endX!), y: Math.max(currentRect.startY!, currentRect.endY!) });
            onAddRectangle({
                startX: Math.min(s.x, e2.x),
                startY: Math.min(s.y, e2.y),
                endX: Math.max(s.x, e2.x),
                endY: Math.max(s.y, e2.y),
                color: rectangleColor,
                opacity: 0.3
            });
        }

        setIsDrawingRect(false);
        setCurrentRect(null);
    }, [isDrawingRect, currentRect, onAddRectangle, rectangleColor]);

    // Global listeners for rectangle drawing
    useEffect(() => {
        if (!isDrawingRect) return;

        const handleMove = (e: MouseEvent | TouchEvent) => {
            e.preventDefault();
            const coords = getEventCoords(e);
            if (coords) handleRectMove(coords.clientX, coords.clientY);
        };

        const handleEnd = () => {
            handleRectEnd();
        };

        document.addEventListener('mousemove', handleMove);
        document.addEventListener('mouseup', handleEnd);
        document.addEventListener('touchmove', handleMove, { passive: false });
        document.addEventListener('touchend', handleEnd);

        return () => {
            document.removeEventListener('mousemove', handleMove);
            document.removeEventListener('mouseup', handleEnd);
            document.removeEventListener('touchmove', handleMove);
            document.removeEventListener('touchend', handleEnd);
        };
    }, [isDrawingRect, handleRectMove, handleRectEnd]);

    // === ELEMENT DRAGGING (arrows and rectangles in move mode) ===
    const handleElementDragStart = useCallback((type: 'arrow' | 'rectangle', id: string, clientX: number, clientY: number) => {
        if (mode !== 'move' || isEraserMode) return;
        const pos = getFieldPosition(clientX, clientY);
        if (pos) {
            setDraggingElement({ type, id, startX: pos.x, startY: pos.y });
        }
    }, [mode, isEraserMode, getFieldPosition]);

    const handleElementDragMove = useCallback((clientX: number, clientY: number) => {
        if (!draggingElement) return;
        const pos = getFieldPosition(clientX, clientY);
        if (!pos) return;

        const deltaX = pos.x - draggingElement.startX;
        const deltaY = pos.y - draggingElement.startY;
        // Visual delta → stored delta
        const storedDelta = storeDelta({ x: deltaX, y: deltaY });

        if (draggingElement.type === 'arrow' && onMoveArrow) {
            onMoveArrow(draggingElement.id, storedDelta.x, storedDelta.y);
        } else if (draggingElement.type === 'rectangle' && onMoveRectangle) {
            onMoveRectangle(draggingElement.id, storedDelta.x, storedDelta.y);
        }

        // Update start position for next delta calculation
        setDraggingElement({ ...draggingElement, startX: pos.x, startY: pos.y });
    }, [draggingElement, getFieldPosition, onMoveArrow, onMoveRectangle]);

    const handleElementDragEnd = useCallback(() => {
        setDraggingElement(null);
    }, []);

    // Global listeners for element dragging
    useEffect(() => {
        if (!draggingElement) return;

        const handleMove = (e: MouseEvent | TouchEvent) => {
            e.preventDefault();
            const coords = getEventCoords(e);
            if (coords) handleElementDragMove(coords.clientX, coords.clientY);
        };

        const handleEnd = () => {
            handleElementDragEnd();
        };

        document.addEventListener('mousemove', handleMove);
        document.addEventListener('mouseup', handleEnd);
        document.addEventListener('touchmove', handleMove, { passive: false });
        document.addEventListener('touchend', handleEnd);

        return () => {
            document.removeEventListener('mousemove', handleMove);
            document.removeEventListener('mouseup', handleEnd);
            document.removeEventListener('touchmove', handleMove);
            document.removeEventListener('touchend', handleEnd);
        };
    }, [draggingElement, handleElementDragMove, handleElementDragEnd]);

    // Global listeners for arrow drawing (to capture movement outside element)
    useEffect(() => {
        if (!isDrawing) return;

        const handleMove = (e: MouseEvent | TouchEvent) => {
            e.preventDefault();
            const coords = getEventCoords(e);
            if (coords) handleDrawMove(coords.clientX, coords.clientY);
        };

        const handleEnd = () => {
            handleDrawEnd();
        };

        document.addEventListener('mousemove', handleMove);
        document.addEventListener('mouseup', handleEnd);
        document.addEventListener('touchmove', handleMove, { passive: false });
        document.addEventListener('touchend', handleEnd);

        return () => {
            document.removeEventListener('mousemove', handleMove);
            document.removeEventListener('mouseup', handleEnd);
            document.removeEventListener('touchmove', handleMove);
            document.removeEventListener('touchend', handleEnd);
        };
    }, [isDrawing, handleDrawMove, handleDrawEnd]);

    // Field event handlers
    const handleFieldMouseDown = (e: React.MouseEvent) => {
        if (readOnly || isEraserMode || e.button !== 0) return;
        if (mode === 'draw') {
            e.preventDefault();
            handleDrawStart(e.clientX, e.clientY);
        } else if (mode === 'rectangle') {
            e.preventDefault();
            handleRectStart(e.clientX, e.clientY);
        }
    };

    const handleFieldTouchStart = (e: React.TouchEvent) => {
        if (readOnly || isEraserMode) return;
        const coords = getEventCoords(e);
        if (!coords) return;

        if (mode === 'draw') {
            e.preventDefault();
            handleDrawStart(coords.clientX, coords.clientY);
        } else if (mode === 'rectangle') {
            e.preventDefault();
            handleRectStart(coords.clientX, coords.clientY);
        }
    };

    // === BORRACHA EM CIRCULO ===
    // O circulo e um pouco maior que a bola (1,5x). Qualquer parte dele sobre um
    // desenho, no momento do clique, apaga esse desenho.
    const eraserRef = useRef<HTMLDivElement>(null);
    const eraserTargets = (clientX: number, clientY: number) => {
        const box = containerRef.current?.getBoundingClientRect();
        if (!box) return null;
        // 1,5x o tamanho da bola de referência (0,85), independente do tamanho atual da bola.
        const radius = Math.max(13, box.width * 0.025 * 0.85 * 1.5 / 2);
        const center = { x: clientX - box.left, y: clientY - box.top };
        const found = findErased(center, radius, { width: box.width, height: box.height }, isVertical, { arrows, rectangles, drawings });
        return { box, radius, center, found };
    };
    const moveEraser = (e: React.PointerEvent) => {
        const el = eraserRef.current;
        const hit = isEraserMode && !readOnly ? eraserTargets(e.clientX, e.clientY) : null;
        if (!el || !hit) return;
        el.style.width = el.style.height = `${hit.radius * 2}px`;
        el.style.transform = `translate(${hit.center.x - hit.radius}px, ${hit.center.y - hit.radius}px)`;
        el.style.opacity = '1';
        el.dataset.hit = hasErased(hit.found) ? 'true' : 'false';
    };
    const handleEraserDown = (e: React.PointerEvent) => {
        if (!isEraserMode || readOnly || e.button !== 0) return;
        moveEraser(e);
        const hit = eraserTargets(e.clientX, e.clientY);
        if (!hit) return;
        hit.found.arrows.forEach(id => onRemoveArrow?.(id));
        hit.found.rectangles.forEach(id => onRemoveRectangle?.(id));
        hit.found.drawings.forEach(id => onRemoveDrawing?.(id));
        if (eraserRef.current) eraserRef.current.dataset.hit = 'false';
    };

    // Responsive Sizing Logic
    const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
    const wrapperRef = useRef<HTMLDivElement>(null);
    const hasTabs = Boolean(tabsSlot);

    useEffect(() => {
        const updateDimensions = () => {
            if (wrapperRef.current) {
                const parent = wrapperRef.current;
                const style = window.getComputedStyle(parent);
                const paddingX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
                const paddingY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);

                const parentWidth = parent.clientWidth - paddingX;
                const parentHeight = parent.clientHeight - paddingY;

                const isVertical = orientation === 'vertical';
                const targetRatio = isVertical ? 68 / 105 : 105 / 68;
                const parentRatio = parentWidth / parentHeight;

                let newWidth, newHeight;

                if (parentRatio > targetRatio) {
                    // Parent is wider than target -> constraint by height
                    newHeight = parentHeight;
                    newWidth = newHeight * targetRatio;
                } else {
                    // Parent is taller than target -> constraint by width
                    newWidth = parentWidth;
                    newHeight = newWidth / targetRatio;
                }

                // Folga para o campo nao encostar na borda do container.
                // No horizontal (desktop) o wrapper ja vem com a proporcao exata
                // e com padding proprio, entao 4% a mais so desperdicaria espaco.
                const buffer = isVertical ? 0.96 : 1;

                setDimensions({
                    width: newWidth * buffer,
                    height: newHeight * buffer
                });
                onFieldBoundsChange?.({
                    left: parent.getBoundingClientRect().left + parseFloat(style.paddingLeft) + (parentWidth - newWidth * buffer) / 2,
                    width: newWidth * buffer,
                });

            }
        };

        // Initial calc
        updateDimensions();

        const observer = new ResizeObserver(updateDimensions);
        if (wrapperRef.current) {
            observer.observe(wrapperRef.current);
        }

        window.addEventListener('resize', updateDimensions);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', updateDimensions);
        };
    }, [orientation, hasTabs, onFieldBoundsChange]);

    // Use calculated dimensions or fallback
    const playerSize = getPlayerSize(dimensions.width || 500) * (playerScale || 1);


    // Double tap detection for touch
    const lastTapRef = useRef<{ time: number; playerId: number | null }>({ time: 0, playerId: null });

    const handlePlayerTouchEnd = (e: React.TouchEvent, player: Player) => {
        // Only handle tap if not dragging
        if (draggingPlayer) return;

        const now = Date.now();
        const DOUBLE_TAP_DELAY = 300;

        if (lastTapRef.current.playerId === player.id && now - lastTapRef.current.time < DOUBLE_TAP_DELAY) {
            // Double tap detected
            e.preventDefault();
            onPlayerDoubleClick?.(player);
            lastTapRef.current = { time: 0, playerId: null };
        } else {
            lastTapRef.current = { time: now, playerId: player.id };
        }
    };

    // Deslocamento (em coordenadas guardadas) do jogador que esta sendo arrastado: as setas e
    // linhas vinculadas a ele sao desenhadas com esse mesmo deslocamento enquanto o dedo/mouse anda.
    const linkDelta = draggingPlayer && tempPosition && dragLinks
        ? (() => {
            const from = orientPos(draggingPlayer.position);
            return storeDelta({ x: tempPosition.x - from.x, y: tempPosition.y - from.y });
        })()
        : null;
    // Sem `onShiftArrow` a seta anda inteira (o mesmo que acontece ao soltar).
    const linkedArrows = new Map((linkDelta ? dragLinks!.arrows : []).map(l => [l.key, !onShiftArrow ? 'both' as const : l.part]));
    const linkedLines = new Map((linkDelta ? dragLinks!.drawings : []).map(l => [l.key, l.part]));
    const shownDrawings = linkDelta && linkedLines.size
        ? drawings.map(d => d.type === 'line' && linkedLines.has(d.id) ? shiftSegment(d, linkedLines.get(d.id)!, linkDelta.x, linkDelta.y) : d)
        : drawings;

    // Theme
    const { theme } = useTheme();

    return (
        <div ref={wrapperRef} className={`w-full h-full flex ${orientation === 'vertical' ? 'items-stretch' : 'items-center'} justify-center overflow-hidden relative ${orientation === 'vertical' ? (tabsSlot ? 'pt-7' : '') : (tabsSlot ? 'pt-12 px-2 pb-2' : 'p-2')}`}>
            <div
                className="relative flex flex-col items-start justify-center"
                style={orientation === 'vertical' ? {
                    width: '100%',
                    height: '100%',
                } : {
                    width: dimensions.width ? `${dimensions.width}px` : '100%',
                    height: dimensions.height ? `${dimensions.height}px` : 'auto',
                    aspectRatio: !dimensions.width ? '105 / 68' : undefined,
                    maxWidth: '100%',
                    maxHeight: '100%',
                }}
            >
                {tabsSlot && (
                    <div className="absolute bottom-full left-0 z-10 w-full">
                        {tabsSlot}
                    </div>
                )}

                <div
                    ref={containerRef}
                    /* Alvo estavel para o html2canvas capturar so o campo. */
                    data-field-capture=""
                    /* O gramado e os jogadores usam sempre as cores do tema escuro. */
                    data-theme="dark"
                    data-orientation={orientation}
                    data-pitch={theme === 'dark' ? 'night' : 'day'}
                    className={`
                        z14-pitch w-full h-full relative
                        rounded-xl ${tabsSlot ? 'rounded-t-none' : ''} overflow-hidden select-none
                        ${mode === 'draw' || mode === 'rectangle' ? 'cursor-crosshair' : ''}
                        ${isEraserMode ? 'cursor-none' : ''}
                        ${mode === 'move' && !isEraserMode ? 'cursor-default' : ''}
                    `}
                    style={{ touchAction: 'none' }}
                    onMouseDown={handleFieldMouseDown}
                    onTouchStart={handleFieldTouchStart}
                    onPointerDown={isEraserMode ? handleEraserDown : undefined}
                    onPointerMove={isEraserMode ? moveEraser : undefined}
                    onPointerLeave={isEraserMode ? () => { if (eraserRef.current) eraserRef.current.style.opacity = '0'; } : undefined}
                >
                    {isEraserMode && !readOnly && (
                        <div ref={eraserRef} aria-hidden data-eraser="" className="z14-eraser pointer-events-none absolute left-0 top-0 z-[60] rounded-full" style={{ opacity: 0 }} />
                    )}
                    {/* Field Lines */}
                    <FieldLines orientation={orientation} />

                    {/* Website Branding */}
                    <div
                        className="absolute pointer-events-none z-0 text-[11px] sm:text-[14px] leading-none"
                        style={{
                            bottom: '3.5%',
                            right: 'calc(3% + 2.4cqmin + 6px)',
                            fontFamily: '"New Amsterdam", "InterVariable", "Inter", sans-serif',
                            letterSpacing: 0,
                            color: 'rgba(0, 0, 0, 0.5)',
                        }}
                    >
                        zona14.app.br
                    </div>

                    {/* BALL */}
                    {showBall && (ballPosition || tempBallPosition) && (() => {
                        // tempBallPosition is visual; ballPosition is stored → transform
                        const bp = (draggingBall && tempBallPosition)
                            ? tempBallPosition
                            : orientPos(ballPosition!);
                        return (
                        <div
                            className="absolute z-20 cursor-move"
                            style={{
                                left: `${bp.x}%`,
                                top: `${bp.y}%`,
                                width: `${2.5 * ballScale}%`, // Scaled size
                                aspectRatio: '1/1',
                                transform: 'translate(-50%, -50%)'
                            }}
                            onMouseDown={handleBallMouseDown}
                            onTouchStart={handleBallMouseDown}
                        >
                            <SoccerBall className="w-full h-full drop-shadow-md" />
                        </div>
                        );
                    })()}

                    {/* Arrows and Rectangles Layer - Using SVG */}
                    {/* SVG itself has pointer-events: none to allow clicks to pass through to players */}
                    {/* Individual elements (arrows/rectangles) have pointer-events: auto when interactive */}
                    <svg
                        className={`absolute inset-0 w-full h-full overflow-visible ${(isEraserMode || mode === 'move') ? 'z-30' : 'z-10'}`}
                        style={{ pointerEvents: 'none' }}
                        preserveAspectRatio="none"
                    >
                        {/* Arrow head marker definitions */}
                        <defs>
                            {arrows.map(arrow => <marker key={arrow.id} id={`${markerPrefix}-${arrow.id}`} markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto" markerUnits="userSpaceOnUse"><polygon points="0,0 10,5 0,10 2,5" fill={arrow.color || '#FFFFFF'} /></marker>)}
                            <marker
                                id={`${markerPrefix}-arrowhead-temp`}
                                markerWidth="10"
                                markerHeight="10"
                                refX="9"
                                refY="5"
                                orient="auto"
                                markerUnits="userSpaceOnUse"
                            >
                                <polygon points="0,0 10,5 0,10 2,5" fill={drawingColor} />
                            </marker>
                        </defs>

                        {/* Saved arrows */}
                        {arrows.map(saved => {
                            const arrow = linkDelta && linkedArrows.has(saved.id)
                                ? shiftSegment(saved, linkedArrows.get(saved.id)!, linkDelta.x, linkDelta.y)
                                : saved;
                            return (
                            <line
                                key={arrow.id}
                                x1={`${isVertical ? (100 - arrow.startY) : arrow.startX}%`}
                                y1={`${isVertical ? arrow.startX : arrow.startY}%`}
                                x2={`${isVertical ? (100 - arrow.endY) : arrow.endX}%`}
                                y2={`${isVertical ? arrow.endX : arrow.endY}%`}
                                stroke={arrow.color || '#FFFFFF'}
                                strokeWidth={compact ? "1.5" : "2"}
                                strokeDasharray="8,5"
                                strokeLinecap="round"
                                markerEnd={`url(#${markerPrefix}-${arrow.id})`}
                                opacity="0.85"
                                style={{ cursor: 'default', pointerEvents: 'none' }}
                            />
                            );
                        })}

                        {/* Saved rectangles */}
                        {rectangles.map(rect => {
                            const rx = isVertical ? (100 - rect.endY) : rect.startX;
                            const ry = isVertical ? rect.startX : rect.startY;
                            const rw = isVertical ? (rect.endY - rect.startY) : (rect.endX - rect.startX);
                            const rh = isVertical ? (rect.endX - rect.startX) : (rect.endY - rect.startY);
                            return (
                            <rect
                                key={rect.id}
                                x={`${rx}%`}
                                y={`${ry}%`}
                                width={`${rw}%`}
                                height={`${rh}%`}
                                fill={rect.color}
                                opacity={rect.opacity}
                                stroke={rect.color}
                                strokeWidth={mode === 'move' ? "2" : "1"}
                                rx="2"
                                onMouseDown={mode === 'move' && !isEraserMode ? (e) => {
                                    e.stopPropagation();
                                    handleElementDragStart('rectangle', rect.id, e.clientX, e.clientY);
                                } : undefined}
                                style={{
                                    cursor: mode === 'move' && !isEraserMode ? 'grab' : 'default',
                                    pointerEvents: mode === 'move' && !isEraserMode ? 'auto' : 'none'
                                }}
                            />
                            );
                        })}

                        {/* Arrow being drawn */}
                        {isDrawing && currentArrow && currentArrow.startX !== undefined && (
                            <line
                                x1={`${currentArrow.startX}%`}
                                y1={`${currentArrow.startY}%`}
                                x2={`${currentArrow.endX}%`}
                                y2={`${currentArrow.endY}%`}
                                stroke={drawingColor}
                                strokeWidth="2"
                                strokeDasharray="8,5"
                                strokeLinecap="round"
                                markerEnd={`url(#${markerPrefix}-arrowhead-temp)`}
                                opacity="0.6"
                            />
                        )}

                        {/* Rectangle being drawn */}
                        {isDrawingRect && currentRect && currentRect.startX !== undefined && (
                            <rect
                                x={`${Math.min(currentRect.startX, currentRect.endX ?? 0)}%`}
                                y={`${Math.min(currentRect.startY!, currentRect.endY ?? 0)}%`}
                                width={`${Math.abs((currentRect.endX ?? 0) - (currentRect.startX ?? 0))}%`}
                                height={`${Math.abs((currentRect.endY ?? 0) - (currentRect.startY ?? 0))}%`}
                                fill={rectangleColor}
                                opacity="0.4"
                                stroke={rectangleColor}
                                strokeWidth="2"
                                strokeDasharray="5,5"
                                rx="2"
                            />
                        )}
                    </svg>

                    <FieldDrawingLayer drawings={shownDrawings} mode={mode} color={drawingColor} vertical={isVertical} readOnly={readOnly} erasing={isEraserMode}
                        onAdd={onAddDrawing} onUpdate={onUpdateDrawing} onRemove={onRemoveDrawing} />

                    {/* Players Layer */}
                    <div className="absolute inset-0 z-40 pointer-events-none">
                        {players.map(player => {
                            const isDragging = draggingPlayer?.id === player.id;
                            // tempPosition is in visual coords; player.position is stored → transform
                            const dPos = (isDragging && tempPosition)
                                ? tempPosition
                                : orientPos(player.position);

                            return (
                                <div
                                    key={player.id}
                                    data-field-player=""
                                    className={`
                                    absolute select-none flex flex-col items-center justify-center
                                    ${isDragging ? 'z-50' : 'z-10 hover:z-40'}
                                    ${readOnly
                                            ? `pointer-events-auto ${playerNotes?.[player.id] ? 'cursor-pointer' : 'cursor-default'}`
                                            : (mode !== 'move' || isEraserMode ? '' : 'cursor-grab active:cursor-grabbing pointer-events-auto')
                                        }
                                `}
                                    style={{
                                        left: `${dPos.x}%`,
                                        top: `${dPos.y}%`,
                                        transform: 'translate(-50%, -50%)',
                                        touchAction: 'none'
                                    }}
                                    onMouseDown={(e) => !readOnly && handlePlayerMouseDown(e, player)}
                                    onTouchStart={(e) => !readOnly && handlePlayerMouseDown(e, player)}
                                    onTouchEnd={(e) => handlePlayerTouchEnd(e, player)}
                                    onDoubleClick={() => onPlayerDoubleClick?.(player)}
                                    onContextMenu={!readOnly && onPlayerContextMenu ? (e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        onPlayerContextMenu(player, e.clientX, e.clientY);
                                    } : undefined}
                                >
                                    {/* Sem indicador de anotacao/evento aqui: por decisao de design
                                        esses indicativos vivem apenas na lista lateral do time. */}
                                    <div className="relative w-fit">
                                        {(() => {
                                            const size = compact ? 24 : playerSize;
                                            const isSelected = selectedPlayerId === player.id;
                                            return (
                                                <div
                                                    className={`
                                                    z14-piece
                                                    flex items-center justify-center
                                                    transition-transform duration-75
                                                    ${isDragging ? 'scale-110' : (readOnly ? '' : 'hover:scale-105')}
                                                    ${isSelected ? 'z14-piece-selected' : ''}
                                                `}
                                                    style={{
                                                        width: size,
                                                        height: size,
                                                        // Quadrado de cantos arredondados: marca do campinho do Zona 14.
                                                        borderRadius: Math.round(size * 0.3),
                                                        fontSize: compact ? 11 : Math.round(size * (String(player.number).length > 2 ? 0.36 : 0.44)),
                                                        color: player.borderColor || player.color || playerColor,
                                                        '--piece-bg': player.backgroundColor || '#090909',
                                                        '--piece-accent': player.borderColor || player.color || playerColor,
                                                    } as React.CSSProperties}
                                                >
                                                    <span>{player.number}</span>
                                                </div>
                                            );
                                        })()}
                                    </div>

                                    {showLabels && (
                                        // Tamanho unico para todos os nomes: nome comprido
                                        // nao encolhe a fonte. Tambem nao trunca — sem
                                        // max-width e sem ellipsis, de proposito.
                                        <div
                                            className="z14-piece-label mt-1 px-1.5 pb-px pt-0.5 text-center pointer-events-none"
                                            style={{
                                                fontSize: Math.max(9, Math.round(playerSize * 0.3)),
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {fieldDisplayName(player.name)}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TacticalField;
