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

interface DeleteTarget { id: string; title: string; left: number; top: number }
interface ActionTarget { board: AnalysisBoard; left: number; top: number; anchor: HTMLElement }

const ACTIONS_W = 200;

const CONFIRM_W = 288;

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
                setActionTarget({ board, anchor, left: Math.max(8, Math.min(rect.left, window.innerWidth - ACTIONS_W - 8)), top: rect.bottom + 8 });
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

    const askDelete = (board: AnalysisBoard, anchor: HTMLElement) => {
        const rect = (anchor.closest('[data-tab]') ?? anchor).getBoundingClientRect();
        setDeleteTarget({
            id: board.id,
            title: board.title,
            left: Math.max(8, Math.min(rect.left, window.innerWidth - CONFIRM_W - 8)),
            top: rect.bottom + 8,
        });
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

    const tabClass = (active: boolean) => `
        group relative flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full px-3.5 text-[13px] transition-colors duration-150 lg:rounded-md lg:px-3 xl:h-[34px]
        ${active ? 'font-semibold text-content-primary' : 'font-medium text-content-muted hover:text-content-primary'}
    `;
    const squareBtn = 'grid h-8 min-h-0 w-8 min-w-0 shrink-0 place-items-center rounded-full transition-colors lg:rounded-md xl:h-[34px] xl:w-[34px]';
    const arrowBtn = (enabled: boolean) => `${squareBtn} ${enabled ? 'text-content-secondary hover:bg-surface-hover hover:text-content-primary' : 'cursor-default text-content-muted opacity-35'}`;

    return (
        <div data-analysis-tabs="" className="flex max-w-full select-none items-center gap-1 lg:w-max lg:gap-0.5 lg:rounded-control lg:bg-surface-overlay lg:p-[3px]" style={{ WebkitTouchCallout: 'none' }}>
            {overflowing && (
                <button type="button" onClick={() => scrollByPage(-1)} disabled={!edges.left} aria-label="Ver cenas anteriores" title="Cenas anteriores" className={arrowBtn(edges.left)}>
                    <ChevronLeft size={16} />
                </button>
            )}

            <div
                ref={scrollerRef}
                className="relative flex min-w-0 items-center gap-1 overflow-x-auto lg:gap-0.5"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
                {indicator && (
                    <span
                        aria-hidden
                        className="pointer-events-none absolute left-0 top-0 rounded-full bg-surface-hover shadow-[inset_0_0_0_1px_rgb(var(--c-border-strong))] transition-[transform,width,height] lg:rounded-md lg:shadow-none duration-300 ease-[cubic-bezier(.3,.9,.3,1)] motion-reduce:transition-none"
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
                                    value={editTitle}
                                    onChange={e => setEditTitle(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    onBlur={saveEditing}
                                    className="w-32 rounded-md border border-transparent bg-surface-base px-2 py-0.5 text-base text-content-primary lg:w-28 lg:text-xs focus:border-brand-primary focus:outline-none"
                                />
                                <button onClick={saveEditing} aria-label="Salvar nome da cena" className="text-brand-primary">
                                    <Check size={14} />
                                </button>
                            </div>
                        ) : (
                            <>
                                <span className="max-w-[120px] truncate lg:max-w-[140px]">{board.title}</span>
                                {!readOnly && (
                                    <span className={`-mr-1 hidden items-center gap-0.5 lg:flex ${activeBoardId === board.id ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                startEditing(board);
                                            }}
                                            className="rounded p-1 text-content-muted hover:bg-surface-base hover:text-content-primary"
                                            title="Renomear cena"
                                            aria-label="Renomear cena"
                                        >
                                            <Edit2 size={13} />
                                        </button>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                askDelete(board, e.currentTarget);
                                            }}
                                            className="rounded p-1 text-content-muted hover:bg-red-500/20 hover:text-red-400"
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
                <button type="button" onClick={() => scrollByPage(1)} disabled={!edges.right} aria-label="Ver mais cenas" title="Mais cenas" className={arrowBtn(edges.right)}>
                    <ChevronRight size={16} />
                </button>
            )}

            {!readOnly && (
                <button
                    onClick={onAddBoard}
                    className={`${squareBtn} text-content-muted hover:bg-surface-hover hover:text-content-primary`}
                    title="Nova cena"
                    aria-label="Nova cena"
                >
                    <Plus size={14} />
                </button>
            )}

            {actionTarget && createPortal(
                <div
                    ref={actionsRef}
                    role="menu"
                    aria-label={`Cena ${actionTarget.board.title}`}
                    className="z14-entity-fade fixed z-[130] rounded-card border border-line-strong bg-surface-raised p-1 shadow-pop"
                    style={{ left: actionTarget.left, top: actionTarget.top, width: ACTIONS_W }}
                >
                    <button type="button" role="menuitem" onClick={() => { startEditing(actionTarget.board); setActionTarget(null); }} className="flex w-full items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm font-medium text-content-primary transition-colors active:bg-surface-hover">
                        <Edit2 size={15} className="text-content-muted" />Renomear
                    </button>
                    <button type="button" role="menuitem" onClick={() => { askDelete(actionTarget.board, actionTarget.anchor); setActionTarget(null); }} className="flex w-full items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm font-medium text-red-400 transition-colors active:bg-surface-hover">
                        <Trash2 size={15} />Excluir
                    </button>
                </div>,
                document.body
            )}

            {deleteTarget && createPortal(
                <div
                    ref={confirmRef}
                    role="alertdialog"
                    aria-label={`Excluir a cena ${deleteTarget.title}`}
                    onContextMenu={e => e.preventDefault()}
                    className="fixed z-[130] rounded-control border border-line bg-surface-base p-3 shadow-pop"
                    style={{ left: deleteTarget.left, top: deleteTarget.top, width: CONFIRM_W }}
                >
                    <p className="text-[13px] font-semibold text-content-primary">Excluir a cena “{deleteTarget.title}”?</p>
                    <p className="mt-1 text-xs text-content-muted">A cena e o que foi desenhado nela saem da análise.</p>
                    <div className="mt-3 flex justify-end gap-2">
                        <button type="button" data-cancel="" onClick={() => setDeleteTarget(null)} className="h-8 rounded-control border border-line px-3 text-[13px] font-medium text-content-primary transition-colors hover:bg-surface-overlay">
                            Cancelar
                        </button>
                        <button type="button" onClick={() => { onDeleteBoard(deleteTarget.id); setDeleteTarget(null); }} className="h-8 rounded-control bg-red-500 px-3 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 active:scale-[.98]">
                            Excluir
                        </button>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};