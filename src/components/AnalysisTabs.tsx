import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, X, Edit2, Check, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import type { AnalysisBoard } from '../services/analysisService';

interface AnalysisTabsProps {
    boards: AnalysisBoard[];
    activeBoardId: string | null;
    onSwitchBoard: (boardId: string | null) => void;
    onAddBoard: () => void;
    onUpdateBoardTitle: (boardId: string, newTitle: string) => void;
    onDeleteBoard: (boardId: string) => void;
    readOnly?: boolean;
}

interface DeleteTarget { id: string; title: string }
interface ActionTarget { board: AnalysisBoard; left: number; top: number }

const ACTIONS_W = 248;

export const AnalysisTabs: React.FC<AnalysisTabsProps> = ({
    boards,
    activeBoardId,
    onSwitchBoard,
    onAddBoard,
    onUpdateBoardTitle,
    onDeleteBoard,
    readOnly = false
}) => {
    const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
    const [editTitle, setEditTitle] = useState('');
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const confirmRef = useRef<HTMLDivElement>(null);
    // Celular: toque longo numa cena abre Renomear / Excluir (no desktop os botões aparecem na aba).
    const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);
    const actionsRef = useRef<HTMLDivElement>(null);
    const pressRef = useRef<{ timer: number; x: number; y: number } | null>(null);
    const cancelPress = () => { if (pressRef.current) window.clearTimeout(pressRef.current.timer); pressRef.current = null; };
    const startPress = (event: React.PointerEvent<HTMLElement>, board: AnalysisBoard) => {
        if (readOnly || event.pointerType === 'mouse') return;
        cancelPress();
        const anchor = event.currentTarget;
        pressRef.current = {
            x: event.clientX, y: event.clientY,
            timer: window.setTimeout(() => {
                pressRef.current = null;
                const rect = anchor.getBoundingClientRect();
                setActionTarget({ board, left: Math.max(8, Math.min(rect.left, window.innerWidth - ACTIONS_W - 8)), top: rect.bottom + 8 });
                navigator.vibrate?.(10);
            }, 500),
        };
    };
    const movePress = (event: React.PointerEvent) => {
        const press = pressRef.current;
        if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) cancelPress();
    };

    // Muitas cenas: as abas rolam na horizontal. As setas aparecem só quando há
    // abas escondidas e ficam desativadas na ponta; o "+" fica sempre à vista.
    const scrollerRef = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ left: false, right: false });
    const overflowing = edges.left || edges.right;
    // Fundo da aba ativa: um único bloco que desliza até a aba escolhida.
    const [indicator, setIndicator] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

    const measure = useCallback(() => {
        const el = scrollerRef.current;
        if (!el) return;
        const left = el.scrollLeft > 1;
        const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
        setEdges(prev => prev.left === left && prev.right === right ? prev : { left, right });
        const tab = el.querySelector<HTMLElement>('[data-active-tab="true"]');
        setIndicator(prev => {
            if (!tab) return null;
            const next = { left: tab.offsetLeft, top: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight };
            return prev && prev.left === next.left && prev.top === next.top && prev.width === next.width && prev.height === next.height ? prev : next;
        });
    }, []);

    useLayoutEffect(() => { measure(); }, [measure, activeBoardId, boards, editingBoardId]);

    useEffect(() => {
        const el = scrollerRef.current;
        if (!el) return;
        const wheel = (e: WheelEvent) => {
            if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
            e.preventDefault();
            el.scrollLeft += e.deltaY;
        };
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        Array.from(el.children).forEach(child => observer.observe(child));
        el.addEventListener('scroll', measure, { passive: true });
        el.addEventListener('wheel', wheel, { passive: false });
        return () => {
            observer.disconnect();
            el.removeEventListener('scroll', measure);
            el.removeEventListener('wheel', wheel);
        };
    }, [boards.length, measure]);

    // A cena ativa (inclusive a recém-criada) sempre aparece inteira.
    useEffect(() => {
        scrollerRef.current
            ?.querySelector<HTMLElement>('[data-active-tab="true"]')
            ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }, [activeBoardId, boards.length]);

    const scrollByPage = (direction: -1 | 1) => {
        const el = scrollerRef.current;
        if (el) el.scrollBy({ left: direction * Math.max(120, el.clientWidth * 0.7), behavior: 'smooth' });
    };

    // Confirmação de exclusão: janelinha ancorada na aba (como o menu do jogador).
    useEffect(() => {
        if (!deleteTarget) return;
        confirmRef.current?.querySelector<HTMLButtonElement>('button[data-cancel]')?.focus();
        const close = () => setDeleteTarget(null);
        const outside = (e: PointerEvent) => { if (!confirmRef.current?.contains(e.target as Node)) close(); };
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('keydown', key, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('pointerdown', outside, true);
            document.removeEventListener('keydown', key, true);
            window.removeEventListener('resize', close);
        };
    }, [deleteTarget]);

    useEffect(() => {
        if (!actionTarget) return;
        const close = () => setActionTarget(null);
        const outside = (e: PointerEvent) => { if (!actionsRef.current?.contains(e.target as Node)) close(); };
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('keydown', key, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('pointerdown', outside, true);
            document.removeEventListener('keydown', key, true);
            window.removeEventListener('resize', close);
        };
    }, [actionTarget]);
    useEffect(() => cancelPress, []);

    const askDelete = (board: AnalysisBoard) => {
        setDeleteTarget({ id: board.id, title: board.title });
    };

    const startEditing = (board: AnalysisBoard) => {
        setEditingBoardId(board.id);
        setEditTitle(board.title);
    };

    const saveEditing = () => {
        if (editingBoardId && editTitle.trim()) {
            onUpdateBoardTitle(editingBoardId, editTitle.trim());
        }
        setEditingBoardId(null);
        setEditTitle('');
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            saveEditing();
        } else if (e.key === 'Escape') {
            setEditingBoardId(null);
            setEditTitle('');
        }
    };

    const tabClass = (active: boolean) => `z-scene group relative !gap-1 ${active ? 'is-current' : ''}`;
    const arrowBtn = 'z-scene add !min-h-0 !min-w-0 disabled:pointer-events-none disabled:opacity-45';
    const actBtn = 'grid h-6 w-6 place-items-center rounded-sm text-z-text-3 transition-colors';

    return (
        <div data-analysis-tabs="" className="z-scenes z14-scenes max-w-full select-none lg:w-max" style={{ WebkitTouchCallout: 'none' }}>
            {overflowing && (
                <button type="button" onClick={() => scrollByPage(-1)} disabled={!edges.left} aria-label="Ver cenas anteriores" title="Cenas anteriores" className={arrowBtn}>
                    <ChevronLeft size={16} />
                </button>
            )}

            <div
                ref={scrollerRef}
                className="relative flex min-w-0 items-center gap-0.5 overflow-x-auto"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
                {/* Fundo da aba ativa: um bloco de vidro que desliza até a aba escolhida. */}
                {indicator && (
                    <span
                        aria-hidden
                        className="z14-scene-thumb"
                        style={{ width: indicator.width, height: indicator.height, transform: `translate(${indicator.left}px, ${indicator.top}px)` }}
                    />
                )}

                {/* Cena principal (raiz da análise) */}
                <div onClick={() => onSwitchBoard(null)} data-tab="" data-active-tab={activeBoardId === null} className={tabClass(activeBoardId === null)}>
                    <span>Principal</span>
                </div>

                {boards.map(board => (
                    <div
                        key={board.id}
                        onClick={() => onSwitchBoard(board.id)}
                        data-tab=""
                        data-active-tab={activeBoardId === board.id}
                        onPointerDown={e => startPress(e, board)}
                        onPointerMove={movePress}
                        onPointerUp={cancelPress}
                        onPointerCancel={cancelPress}
                        onContextMenu={e => { if (!readOnly) e.preventDefault(); }}
                        onDoubleClick={(e) => {
                            if (readOnly) return;
                            e.stopPropagation();
                            startEditing(board);
                        }}
                        className={tabClass(activeBoardId === board.id)}
                    >
                        {editingBoardId === board.id ? (
                            <div className="flex w-full items-center gap-1" onClick={e => e.stopPropagation()}>
                                <input
                                    autoFocus
                                    type="text"
                                    aria-label="Nome da cena"
                                    value={editTitle}
                                    onChange={e => setEditTitle(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    onBlur={saveEditing}
                                    className="h-7 w-32 rounded-sm border border-z-lime-ring bg-z-fill px-2 text-base font-bold text-z-text outline-none lg:w-28 lg:text-[13px]"
                                />
                                <button onClick={saveEditing} aria-label="Salvar nome da cena" className={`${actBtn} !min-h-0 !min-w-0 !text-z-lime-text hover:bg-z-fill-hover`}>
                                    <Check size={14} />
                                </button>
                            </div>
                        ) : (
                            <>
                                <span className="max-w-[120px] truncate lg:max-w-[140px]">{board.title}</span>
                                {!readOnly && (
                                    <span className={`-mr-1.5 hidden items-center lg:flex ${activeBoardId === board.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                startEditing(board);
                                            }}
                                            className={`${actBtn} hover:bg-z-fill-hover hover:text-z-text`}
                                            title="Renomear cena"
                                            aria-label="Renomear cena"
                                        >
                                            <Edit2 size={13} />
                                        </button>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                askDelete(board);
                                            }}
                                            className={`${actBtn} hover:bg-z-danger-soft hover:text-z-danger`}
                                            title="Excluir cena"
                                            aria-label="Excluir cena"
                                        >
                                            <X size={14} />
                                        </button>
                                    </span>
                                )}
                            </>
                        )}
                    </div>
                ))}
            </div>

            {overflowing && (
                <button type="button" onClick={() => scrollByPage(1)} disabled={!edges.right} aria-label="Ver mais cenas" title="Mais cenas" className={arrowBtn}>
                    <ChevronRight size={16} />
                </button>
            )}

            {/* O "+" fica fora da área que rola: sempre à vista. */}
            {!readOnly && (
                <button onClick={onAddBoard} className="z-scene add !min-h-0 !min-w-0" title="Nova cena" aria-label="Nova cena">
                    <Plus size={16} />
                </button>
            )}

            {actionTarget && createPortal(
                <div
                    ref={actionsRef}
                    role="menu"
                    aria-label={`Cena ${actionTarget.board.title}`}
                    className="z-menu fixed"
                    style={{ left: actionTarget.left, top: actionTarget.top }}
                >
                    <button type="button" role="menuitem" onClick={() => { startEditing(actionTarget.board); setActionTarget(null); }} className="it">
                        <Edit2 size={16} />Renomear
                    </button>
                    <hr />
                    <button type="button" role="menuitem" onClick={() => { askDelete(actionTarget.board); setActionTarget(null); }} className="it danger">
                        <Trash2 size={16} />Excluir cena
                    </button>
                </div>,
                document.body
            )}

            {deleteTarget && createPortal(
                <div className="z-modal-layer" onContextMenu={e => e.preventDefault()}>
                    <div className="z-scrim" aria-hidden />
                    <div
                        ref={confirmRef}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="z14-delete-scene-title"
                        className="z-modal sm"
                    >
                        <div className="mh">
                            <h3 id="z14-delete-scene-title">Excluir a cena “{deleteTarget.title}”?</h3>
                        </div>
                        <div className="mb">A cena e o que foi desenhado nela saem da análise.</div>
                        <div className="mf">
                            <button type="button" data-cancel="" onClick={() => setDeleteTarget(null)} className="z-btn secondary">
                                Cancelar
                            </button>
                            <button type="button" onClick={() => { onDeleteBoard(deleteTarget.id); setDeleteTarget(null); }} className="z-btn danger">
                                Excluir cena
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};
